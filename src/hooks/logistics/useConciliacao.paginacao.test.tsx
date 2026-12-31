import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";

interface Op {
  m: string;
  args: unknown[];
}

const mocks = vi.hoisted(() => ({
  entregas: [] as unknown[],
  chamadas: [] as Op[][],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      // Cada `from` e um construtor novo, como no PostgREST real: o range de uma
      // pagina nao pode encostar na seguinte.
      const ops: Op[] = [];
      mocks.chamadas.push(ops);
      const builder: unknown = new Proxy(
        {},
        {
          get(_alvo, prop: string) {
            if (prop === "then") {
              const faixa = ops.find((o) => o.m === "range");
              const [ini, fim] = (faixa?.args ?? [0, -1]) as [number, number];
              const resultado = {
                data: faixa ? mocks.entregas.slice(ini, fim + 1) : null,
                error: null,
              };
              return (
                ok: (v: unknown) => unknown,
                ko: (e: unknown) => unknown,
              ) => Promise.resolve(resultado).then(ok, ko);
            }
            return (...args: unknown[]) => {
              ops.push({ m: prop, args });
              return builder;
            };
          },
        },
      );
      return builder;
    },
  },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false }),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useConciliacao } from "@/hooks/logistics/useConciliacao";
import type { Conciliacao } from "@/hooks/logistics/useConciliacao";

const conciliacao = {
  id: "c1",
  nome: "Ano inteiro",
  periodo_inicio: "2026-01-01",
  periodo_fim: "2026-12-31",
} as unknown as Conciliacao;

describe("useConciliacao paginacao das entregas", () => {
  beforeEach(() => {
    mocks.chamadas.length = 0;
  });

  it("periodo com mais de uma pagina carrega todas as entregas", async () => {
    const total = 2501;
    mocks.entregas = Array.from({ length: total }, (_, i) => ({
      id: `e${i}`,
      numero_entrega: `ENT-${i}`,
      created_at: "2026-01-10",
      valor_frete: 10,
      transportadora: null,
    }));

    const { result } = renderHookWithQuery(() => useConciliacao());
    act(() => result.current.setSelectedConciliacao(conciliacao));

    await waitFor(
      () => expect(result.current.entregasSistema).toHaveLength(total),
      { timeout: 5000 },
    );

    const faixas = mocks.chamadas
      .filter((ops) => ops[0]?.args[0]?.toString().includes("numero_entrega"))
      .map((ops) => ops.find((o) => o.m === "range")?.args as number[]);

    expect(faixas).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });
});
