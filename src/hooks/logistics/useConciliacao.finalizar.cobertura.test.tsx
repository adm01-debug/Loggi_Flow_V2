import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";

interface Op {
  m: string;
  args: unknown[];
}
interface Resultado {
  data?: unknown;
  error?: { message: string } | null;
  count?: number | null;
}

const mocks = vi.hoisted(() => ({
  chamadas: [] as Array<{ table: string; ops: Op[] }>,
  handler: null as null | ((table: string, ops: Op[]) => Resultado),
  flags: { flags: [] as unknown[], isLoading: false },
  readSheetRows: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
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
              const r = mocks.handler?.(table, ops) ?? {};
              const resultado = { data: null, error: null, count: 1, ...r };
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
  useFeatureFlags: () => mocks.flags,
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

vi.mock("@/lib/conciliacaoImport", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/conciliacaoImport")>()),
  readSheetRows: mocks.readSheetRows,
}));

import { useConciliacao } from "@/hooks/logistics/useConciliacao";
import type { Conciliacao } from "@/hooks/logistics/useConciliacao";

const conciliacao = {
  id: "c1",
  nome: "Janeiro",
  periodo_inicio: "2026-01-01",
  periodo_fim: "2026-01-31",
} as unknown as Conciliacao;

function achar(table: string, metodo: string) {
  return mocks.chamadas
    .filter((c) => c.table === table)
    .map((c) => c.ops)
    .filter((ops) => ops[0]?.m === metodo);
}

function tipo(ops: Op[]) {
  return ops[0]?.m;
}

const dados = {
  itens: [
    { id: "i1", valor: 100, referencia_externa: "ENT-100" },
    { id: "i2", valor: 240, referencia_externa: "ENT-200" },
  ] as unknown[],
  pendentes: [] as unknown[] | null,
  resumo: [] as unknown[],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.chamadas.length = 0;
  mocks.flags = { flags: [], isLoading: false };
  dados.pendentes = [];
  dados.resumo = [];
  mocks.handler = (table, ops) => {
    const metodo = tipo(ops);
    if (table === "conciliacao_itens_importados" && metodo === "select") {
      if (ops.some((o) => o.m === "eq" && o.args[0] === "status")) {
        return { data: dados.pendentes };
      }
      if (ops[0].args[0] === "status, diferenca_valor") {
        return { data: dados.resumo };
      }
      return { data: dados.itens };
    }
    if (table === "entregas") {
      return {
        data: [
          {
            id: "e1",
            numero_entrega: "ENT-100",
            created_at: "2026-01-10",
            valor_frete: 100,
            transportadora: { nome_fantasia: "Rapido" },
          },
          {
            id: "e2",
            numero_entrega: "ENT-200",
            created_at: "2026-01-11",
            valor_frete: 250,
            transportadora: { nome_fantasia: "Veloz" },
          },
        ],
      };
    }
    return { count: 1 };
  };
});

async function montarSelecionado() {
  const hook = renderHookWithQuery(() => useConciliacao());
  act(() => hook.result.current.setSelectedConciliacao(conciliacao));
  await waitFor(() =>
    expect(hook.result.current.itensImportados).toHaveLength(2),
  );
  await waitFor(() =>
    expect(hook.result.current.entregasSistema).toHaveLength(2),
  );
  return hook;
}

describe("useConciliacao finalizar e excluir", () => {
  it("finalizar marca a conciliacao como concluida com contagem exata", async () => {
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.finalizeConciliacao.mutateAsync("c1");
    });

    const [ops] = achar("conciliacoes", "update");
    expect(ops[0].args).toEqual([{ status: "concluida" }, { count: "exact" }]);
    expect(ops).toContainEqual({ m: "eq", args: ["id", "c1"] });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Conciliação finalizada!");
  });

  it("finalizar sem efeito (count 0) mostra erro", async () => {
    mocks.handler = () => ({ count: 0 });
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.finalizeConciliacao
        .mutateAsync("c1")
        .catch(() => undefined);
    });

    expect(mocks.toastError).toHaveBeenCalledWith(
      expect.stringContaining("Finalizar a conciliação: nada foi alterado"),
    );
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it("excluir remove a conciliacao e limpa a selecao", async () => {
    const { result } = await montarSelecionado();
    expect(result.current.selectedConciliacao).not.toBeNull();

    await act(async () => {
      await result.current.deleteConciliacao.mutateAsync("c1");
    });

    const [ops] = achar("conciliacoes", "delete");
    expect(ops[0].args).toEqual([{ count: "exact" }]);
    expect(ops).toContainEqual({ m: "eq", args: ["id", "c1"] });
    await waitFor(() => expect(result.current.selectedConciliacao).toBeNull());
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Conciliação excluída!");
  });

  it("excluir sem efeito mantem a selecao e mostra erro", async () => {
    const { result } = await montarSelecionado();
    mocks.handler = (table, ops) =>
      tipo(ops) === "delete" ? { count: 0 } : { data: [] };

    await act(async () => {
      await result.current.deleteConciliacao
        .mutateAsync("c1")
        .catch(() => undefined);
    });

    expect(mocks.toastError).toHaveBeenCalledWith(
      expect.stringContaining("Excluir a conciliação: nada foi alterado"),
    );
    expect(result.current.selectedConciliacao).not.toBeNull();
  });

  it("erro do banco ao excluir e repassado no toast", async () => {
    mocks.handler = (table, ops) =>
      tipo(ops) === "delete"
        ? { error: { message: "fk em uso" } }
        : { data: [] };
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.deleteConciliacao
        .mutateAsync("c1")
        .catch(() => undefined);
    });

    expect(mocks.toastError).toHaveBeenCalledWith("Erro: fk em uso");
  });
});
