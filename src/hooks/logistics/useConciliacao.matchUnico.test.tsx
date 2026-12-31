import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";

interface Op {
  m: string;
  args: unknown[];
}

const mocks = vi.hoisted(() => ({
  chamadas: [] as Array<{ table: string; ops: Op[] }>,
  entregas: [] as unknown[],
  pendentes: [] as unknown[],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const ops: Op[] = [];
      mocks.chamadas.push({ table, ops });
      const builder: unknown = new Proxy(
        {},
        {
          get(_alvo, prop: string) {
            if (prop === "then") {
              const data =
                table === "entregas" ? mocks.entregas : mocks.pendentes;
              const resultado = { data, error: null, count: 1 };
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

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/conciliacaoImport", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/conciliacaoImport")>()),
  readSheetRows: vi.fn(),
}));

import { useConciliacao } from "@/hooks/logistics/useConciliacao";
import type { Conciliacao } from "@/hooks/logistics/useConciliacao";

const conciliacao = {
  id: "c1",
  nome: "Janeiro",
  periodo_inicio: "2026-01-01",
  periodo_fim: "2026-01-31",
} as unknown as Conciliacao;

const entrega = (id: string, numero: string, valor: number) => ({
  id,
  numero_entrega: numero,
  created_at: "2026-01-10",
  valor_frete: valor,
  transportadora: { nome_fantasia: "Rapido" },
});

function upserts() {
  return mocks.chamadas
    .filter((c) => c.table === "conciliacao_itens_importados")
    .map((c) => c.ops)
    .filter((ops) => ops[0]?.m === "upsert");
}

beforeEach(() => {
  mocks.chamadas.length = 0;
  mocks.entregas = [
    entrega("e1", "ENT-100", 100),
    entrega("e2", "ENT-200", 250),
  ];
  mocks.pendentes = [];
});

async function montar() {
  const hook = renderHookWithQuery(() => useConciliacao());
  act(() => hook.result.current.setSelectedConciliacao(conciliacao));
  await waitFor(() =>
    expect(hook.result.current.entregasSistema).toHaveLength(
      mocks.entregas.length,
    ),
  );
  return hook;
}

describe("useConciliacao.autoMatch — entrega unica por item", () => {
  it("nao reaproveita a mesma entrega em dois lancamentos de mesmo valor", async () => {
    mocks.pendentes = [
      { id: "i1", valor: 100, referencia_externa: "ENT-100" },
      { id: "i2", valor: 100, referencia_externa: "" },
    ];
    const { result } = await montar();

    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.autoMatch.mutateAsync("c1");
    });

    expect(retorno).toEqual({ matched: 1, divergencias: 0, puladas: 0 });
    const atualizacoes = upserts().map(
      (ops) => ops[0].args[0] as Record<string, unknown>,
    );
    expect(atualizacoes).toHaveLength(1);
    expect(atualizacoes[0]).toMatchObject({ id: "i1", item_sistema_id: "e1" });
  });

  it("valor ambiguo sem referencia fica pendente em vez de casar com a primeira", async () => {
    mocks.entregas = [
      entrega("e1", "ENT-100", 100),
      entrega("e3", "ENT-300", 100),
    ];
    mocks.pendentes = [{ id: "i1", valor: 100, referencia_externa: "" }];
    const { result } = await montar();

    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.autoMatch.mutateAsync("c1");
    });

    expect(retorno).toEqual({ matched: 0, divergencias: 0, puladas: 0 });
    expect(upserts()).toHaveLength(0);
  });

  it("referencia vence o valor quando os dois apontam para entregas diferentes", async () => {
    mocks.pendentes = [{ id: "i1", valor: 250, referencia_externa: "ENT-100" }];
    const { result } = await montar();

    await act(async () => {
      await result.current.autoMatch.mutateAsync("c1");
    });

    const atualizacoes = upserts().map(
      (ops) => ops[0].args[0] as Record<string, unknown>,
    );
    expect(atualizacoes).toHaveLength(1);
    expect(atualizacoes[0]).toMatchObject({
      id: "i1",
      item_sistema_id: "e1",
      diferenca_valor: 150,
      status: "divergencia",
    });
  });
});
