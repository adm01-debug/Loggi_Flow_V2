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
  jaPresas: [] as unknown[],
  recusa23505: [] as string[],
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
              // A consulta das ja presas filtra por status; a dos pendentes nao.
              // A consulta das ja presas e a unica que pede SO item_sistema_id.
              const colunas = String(
                (ops.find((o) => o.m === "select")?.args[0] as string) ?? "",
              );
              const procuraPresas = colunas === "item_sistema_id";
              const alvo = ops.find((o) => o.m === "upsert")?.args[0] as
                { item_sistema_id?: string } | undefined;
              if (
                alvo?.item_sistema_id &&
                mocks.recusa23505.includes(alvo.item_sistema_id)
              ) {
                return (ok: (v: unknown) => unknown) =>
                  Promise.resolve({
                    data: null,
                    error: { code: "23505", message: "entrega ja conciliada" },
                    count: null,
                  }).then(ok);
              }
              let data: unknown = null;
              if (table === "entregas") data = mocks.entregas;
              else if (procuraPresas) {
                const range = ops.find((o) => o.m === "range")?.args as
                  [number, number] | undefined;
                data = range
                  ? mocks.jaPresas.slice(range[0], range[1] + 1)
                  : mocks.jaPresas.slice(0, 1000);
              } else if (colunas !== "") data = mocks.pendentes;
              return (
                ok: (v: unknown) => unknown,
                ko: (e: unknown) => unknown,
              ) =>
                Promise.resolve({ data, error: null, count: 1 }).then(ok, ko);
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

describe("useConciliacao.autoMatch e as entregas que ja estao presas", () => {
  beforeEach(() => {
    mocks.chamadas.length = 0;
    mocks.jaPresas = [];
    mocks.recusa23505 = [];
    mocks.entregas = [
      entrega("e1", "ENT-100", 100),
      entrega("e2", "ENT-200", 200),
    ];
  });

  it("nao escolhe entrega que ja pertence a outra conciliacao", async () => {
    mocks.jaPresas = [{ item_sistema_id: "e1" }];
    mocks.pendentes = [{ id: "i1", valor: 100, referencia_externa: "ENT-100" }];

    const { result } = renderHookWithQuery(() => useConciliacao());
    act(() => result.current.setSelectedConciliacao(conciliacao));
    await waitFor(() =>
      expect(result.current.entregasSistema).toHaveLength(
        mocks.entregas.length,
      ),
    );
    await act(async () => {
      await result.current.autoMatch.mutateAsync("c1");
    });

    // e1 esta presa: o item fica pendente em vez de ser escolhido de novo.
    expect(upserts()).toHaveLength(0);
    const consultaPresas = mocks.chamadas
      .filter((c) => c.table === "conciliacao_itens_importados")
      .map((c) => c.ops)
      .find((ops) => ops.some((o) => o.m === "in"));
    expect(consultaPresas).toBeDefined();
    expect(consultaPresas?.some((o) => o.m === "not")).toBe(true);
  });

  it("pula o item que o banco recusa por 23505 e segue com o resto", async () => {
    mocks.recusa23505 = ["e1"];
    mocks.pendentes = [
      { id: "i1", valor: 100, referencia_externa: "ENT-100" },
      { id: "i2", valor: 200, referencia_externa: "ENT-200" },
    ];

    const { result } = renderHookWithQuery(() => useConciliacao());
    act(() => result.current.setSelectedConciliacao(conciliacao));
    await waitFor(() =>
      expect(result.current.entregasSistema).toHaveLength(
        mocks.entregas.length,
      ),
    );
    let retorno: { matched: number; puladas: number } | undefined;
    await act(async () => {
      retorno = await result.current.autoMatch.mutateAsync("c1");
    });

    expect(retorno?.matched).toBe(1);
    expect(retorno?.puladas).toBe(1);
  });

  it("consulta todas as páginas antes de escolher uma entrega", async () => {
    mocks.jaPresas = [
      ...Array.from({ length: 1000 }, (_, i) => ({
        item_sistema_id: `presa-${i}`,
      })),
      { item_sistema_id: "e1" },
    ];
    mocks.pendentes = [{ id: "i1", valor: 100, referencia_externa: "ENT-100" }];

    const { result } = renderHookWithQuery(() => useConciliacao());
    act(() => result.current.setSelectedConciliacao(conciliacao));
    await waitFor(() => expect(result.current.entregasSistema).toHaveLength(2));
    await act(async () => {
      await result.current.autoMatch.mutateAsync("c1");
    });

    expect(upserts()).toHaveLength(0);
    const consultas = mocks.chamadas.filter((c) =>
      c.ops.some((o) => o.m === "select" && o.args[0] === "item_sistema_id"),
    );
    expect(
      consultas.map((c) => c.ops.find((o) => o.m === "range")?.args),
    ).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
    for (const consulta of consultas) {
      expect(consulta.ops).toContainEqual({
        m: "order",
        args: ["id", { ascending: true }],
      });
    }
  });
});
