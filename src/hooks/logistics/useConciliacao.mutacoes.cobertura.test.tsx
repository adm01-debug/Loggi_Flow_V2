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
      if (ops[0].args[0] === "status, valor, diferenca_valor") {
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

describe("useConciliacao.autoMatch", () => {
  it("concilia por referencia ou valor, marca divergencia e atualiza os totais", async () => {
    dados.pendentes = [
      { id: "i1", valor: 100, referencia_externa: "ent-100" },
      { id: "i2", valor: 240, referencia_externa: "ENT-200" },
      { id: "i3", valor: 999, referencia_externa: "zzz" },
    ];
    dados.resumo = [
      { status: "conciliado", valor: 100, diferenca_valor: 0 },
      { status: "divergencia", valor: 240, diferenca_valor: -10 },
      { status: "pendente", valor: 999, diferenca_valor: null },
    ];
    const { result } = await montarSelecionado();

    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.autoMatch.mutateAsync("c1");
    });

    expect(retorno).toEqual({ matched: 1, divergencias: 1, puladas: 0 });
    const atualizacoes = achar("conciliacao_itens_importados", "upsert").map(
      (ops) => ops[0].args[0] as Record<string, unknown>,
    );
    expect(atualizacoes).toHaveLength(2);
    expect(atualizacoes[0]).toMatchObject({
      id: "i1",
      status: "conciliado",
      item_sistema_id: "e1",
      diferenca_valor: 0,
      conciliado_por: "u1",
    });
    expect(atualizacoes[1]).toMatchObject({
      id: "i2",
      status: "divergencia",
      item_sistema_id: "e2",
      diferenca_valor: -10,
    });

    const [totaisOps] = achar("conciliacoes", "update");
    expect(totaisOps[0].args[0]).toEqual({
      total_itens_conciliados: 1,
      total_divergencias: 1,
      diferenca_total: -10,
      valor_total_sistema: 350,
    });
    expect(totaisOps).toContainEqual({ m: "eq", args: ["id", "c1"] });
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Matching: 1 conciliados, 1 divergências",
    );
  });

  it("sem nenhum casamento nao faz upsert mas ainda recalcula os totais", async () => {
    dados.pendentes = [{ id: "i9", valor: 1, referencia_externa: "" }];
    const { result } = await montarSelecionado();

    await act(async () => {
      await result.current.autoMatch.mutateAsync("c1");
    });

    expect(achar("conciliacao_itens_importados", "upsert")).toHaveLength(0);
    const [totaisOps] = achar("conciliacoes", "update");
    expect(totaisOps[0].args[0]).toEqual({
      total_itens_conciliados: 0,
      total_divergencias: 0,
      diferenca_total: 0,
      valor_total_sistema: 0,
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Matching: 0 conciliados, 0 divergências",
    );
  });

  it("sem itens pendentes avisa o usuario e nao grava", async () => {
    dados.pendentes = [];
    const { result } = await montarSelecionado();

    await act(async () => {
      await result.current.autoMatch.mutateAsync("c1").catch(() => undefined);
    });

    expect(mocks.toastError).toHaveBeenCalledWith(
      "Erro: Nenhum item pendente para conciliar",
    );
    expect(achar("conciliacoes", "update")).toHaveLength(0);
  });

  it("modulo desligado barra o matching automatico", async () => {
    mocks.flags = {
      flags: [{ key: "financial_reconciliation_enabled", is_enabled: false }],
      isLoading: false,
    };
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.autoMatch.mutateAsync("c1").catch(() => undefined);
    });

    expect(mocks.toastError).toHaveBeenCalledWith(
      "Erro: Conciliação financeira desativada nas configurações",
    );
    expect(achar("conciliacao_itens_importados", "upsert")).toHaveLength(0);
  });
});

describe("useConciliacao.manualMatch", () => {
  it("vincula a entrega do sistema, calcula a diferenca e recalcula o resumo", async () => {
    dados.resumo = [
      { status: "divergencia", valor: 240, diferenca_valor: -10 },
      { status: "conciliado", valor: 100, diferenca_valor: 0 },
    ];
    const { result } = await montarSelecionado();

    await act(async () => {
      await result.current.manualMatch.mutateAsync({
        itemId: "i2",
        sistemaId: "e2",
        status: "divergencia",
        observacoes: "valor com desconto",
      });
    });

    const updates = achar("conciliacao_itens_importados", "update");
    expect(updates).toHaveLength(1);
    expect(updates[0][0].args).toEqual([
      expect.objectContaining({
        status: "divergencia",
        conciliado_por: "u1",
        observacoes: "valor com desconto",
        item_sistema_id: "e2",
        diferenca_valor: -10,
      }),
      { count: "exact" },
    ]);
    expect(updates[0]).toContainEqual({ m: "eq", args: ["id", "i2"] });

    const [resumoOps] = achar("conciliacoes", "update");
    expect(resumoOps[0].args[0]).toEqual({
      total_itens_conciliados: 1,
      total_divergencias: 1,
      diferenca_total: -10,
      valor_total_sistema: 350,
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Item atualizado!");
  });

  it("ignorar item nao exige entrega e grava observacao nula", async () => {
    const { result } = await montarSelecionado();

    await act(async () => {
      await result.current.manualMatch.mutateAsync({
        itemId: "i1",
        status: "ignorado",
      });
    });

    const [ops] = achar("conciliacao_itens_importados", "update");
    const payload = ops[0].args[0] as Record<string, unknown>;
    expect(payload.status).toBe("ignorado");
    expect(payload.observacoes).toBeNull();
    expect(payload).not.toHaveProperty("item_sistema_id");
  });

  it("sistemaId desconhecido nao vincula nem calcula diferenca", async () => {
    const { result } = await montarSelecionado();

    await act(async () => {
      await result.current.manualMatch.mutateAsync({
        itemId: "i1",
        sistemaId: "nao-existe",
        status: "conciliado",
      });
    });

    const [ops] = achar("conciliacao_itens_importados", "update");
    const payload = ops[0].args[0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty("item_sistema_id");
    expect(payload).not.toHaveProperty("diferenca_valor");
  });

  it("sem conciliacao selecionada nao recalcula o resumo", async () => {
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.manualMatch.mutateAsync({
        itemId: "i1",
        status: "conciliado",
      });
    });

    expect(achar("conciliacoes", "update")).toHaveLength(0);
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Item atualizado!");
  });

  it("RLS escondendo a linha (count 0) vira erro em vez de falso sucesso", async () => {
    mocks.handler = (table, ops) =>
      tipo(ops) === "update" ? { count: 0 } : { data: [] };
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.manualMatch
        .mutateAsync({ itemId: "i1", status: "conciliado" })
        .catch(() => undefined);
    });

    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      expect.stringContaining("Conciliar o item: nada foi alterado"),
    );
  });

  it("erro do banco na atualizacao e mostrado ao usuario", async () => {
    mocks.handler = (table, ops) =>
      tipo(ops) === "update"
        ? { error: { message: "permissao negada" } }
        : { data: [] };
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.manualMatch
        .mutateAsync({ itemId: "i1", status: "ignorado" })
        .catch(() => undefined);
    });

    expect(mocks.toastError).toHaveBeenCalledWith("Erro: permissao negada");
  });
});
