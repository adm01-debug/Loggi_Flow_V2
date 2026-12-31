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

beforeEach(() => {
  vi.clearAllMocks();
  mocks.chamadas.length = 0;
  mocks.flags = { flags: [], isLoading: false };
  mocks.handler = (table, ops) => {
    if (table === "conciliacoes" && tipo(ops) === "select") {
      return { data: [{ id: "c1" }, { id: "c2" }] };
    }
    if (table === "conciliacoes" && tipo(ops) === "insert") {
      return { data: { id: "novo", nome: "Fevereiro" } };
    }
    if (table === "conciliacao_itens_importados" && tipo(ops) === "select") {
      return { data: [{ id: "i1", valor: 10 }] };
    }
    if (table === "entregas") {
      return {
        data: [
          {
            id: "e1",
            numero_entrega: "ENT-1",
            created_at: "2026-01-10",
            valor_frete: 50,
            transportadora: { nome_fantasia: "Rapido" },
          },
          {
            id: "e2",
            numero_entrega: "ENT-2",
            created_at: "2026-01-11",
            valor_frete: null,
            transportadora: null,
          },
        ],
      };
    }
    return {};
  };
});

describe("useConciliacao leitura", () => {
  it("lista as conciliacoes mais recentes primeiro", async () => {
    const { result } = renderHookWithQuery(() => useConciliacao());
    await waitFor(() => expect(result.current.conciliacoes).toHaveLength(2));

    const [ops] = achar("conciliacoes", "select");
    expect(ops).toEqual([
      { m: "select", args: ["*"] },
      { m: "order", args: ["created_at", { ascending: false }] },
    ]);
    expect(result.current.conciliacaoAtiva).toBe(true);
    expect(result.current.selectedConciliacao).toBeNull();
    // sem selecao nao consulta itens nem entregas
    expect(achar("entregas", "select")).toHaveLength(0);
  });

  it("expoe o erro quando a listagem falha", async () => {
    mocks.handler = () => ({ data: null, error: { message: "sem acesso" } });
    const { result } = renderHookWithQuery(() => useConciliacao());
    await waitFor(() => expect(result.current.isErrorConciliacoes).toBe(true));
    expect(result.current.conciliacoes).toEqual([]);
  });

  it("selecionar uma conciliacao carrega itens e entregas do periodo", async () => {
    const { result } = renderHookWithQuery(() => useConciliacao());
    act(() => result.current.setSelectedConciliacao(conciliacao));

    await waitFor(() => expect(result.current.itensImportados).toHaveLength(1));
    await waitFor(() => expect(result.current.entregasSistema).toHaveLength(2));

    const [itensOps] = achar("conciliacao_itens_importados", "select");
    expect(itensOps).toContainEqual({
      m: "eq",
      args: ["conciliacao_id", "c1"],
    });
    expect(itensOps).toContainEqual({
      m: "order",
      args: ["linha_arquivo", { ascending: true }],
    });

    const [entregasOps] = achar("entregas", "select");
    expect(entregasOps).toContainEqual({
      m: "gte",
      args: ["created_at", "2026-01-01"],
    });
    expect(entregasOps).toContainEqual({
      m: "lte",
      args: ["created_at", "2026-01-31"],
    });
    expect(entregasOps).toContainEqual({ m: "range", args: [0, 999] });
    expect(entregasOps).not.toContainEqual({ m: "limit", args: [2000] });

    expect(result.current.entregasSistema).toEqual([
      {
        id: "e1",
        numero: "ENT-1",
        data: "2026-01-10",
        valor: 50,
        transportadora: "Rapido",
        descricao: "Entrega ENT-1",
      },
      {
        id: "e2",
        numero: "ENT-2",
        data: "2026-01-11",
        valor: 0,
        transportadora: "N/A",
        descricao: "Entrega ENT-2",
      },
    ]);
  });

  it("periodo com mais de uma pagina carrega todas as entregas", async () => {
    const total = 2501;
    const todas = Array.from({ length: total }, (_, i) => ({
      id: `e${i}`,
      numero_entrega: `ENT-${i}`,
      created_at: "2026-01-10",
      valor_frete: 10,
      transportadora: null,
    }));
    const anterior = mocks.handler;
    mocks.handler = (table, ops) => {
      if (table !== "entregas") return anterior?.(table, ops) ?? {};
      const faixa = ops.find((o) => o.m === "range");
      if (!faixa) return { data: null, error: { message: "sem range" } };
      const [ini, fim] = faixa.args as [number, number];
      return { data: todas.slice(ini, fim + 1) };
    };

    const { result } = renderHookWithQuery(() => useConciliacao());
    act(() => result.current.setSelectedConciliacao(conciliacao));

    await waitFor(
      () => expect(result.current.entregasSistema).toHaveLength(total),
      { timeout: 5000 },
    );

    const faixas = achar("entregas", "select").map(
      (ops) => (ops.find((o) => o.m === "range")?.args ?? []) as number[],
    );
    expect(faixas).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("conciliacao sem periodo nao aplica filtros de data", async () => {
    const { result } = renderHookWithQuery(() => useConciliacao());
    act(() =>
      result.current.setSelectedConciliacao({
        id: "c9",
        periodo_inicio: null,
        periodo_fim: null,
      } as unknown as Conciliacao),
    );
    await waitFor(() => expect(result.current.entregasSistema).toHaveLength(2));
    const [entregasOps] = achar("entregas", "select");
    expect(entregasOps.some((o) => o.m === "gte" || o.m === "lte")).toBe(false);
  });

  it("falha ao carregar itens marca isErrorItens", async () => {
    mocks.handler = (table, ops) =>
      table === "conciliacao_itens_importados" && tipo(ops) === "select"
        ? { data: null, error: { message: "rls" } }
        : { data: [] };
    const { result } = renderHookWithQuery(() => useConciliacao());
    act(() => result.current.setSelectedConciliacao(conciliacao));
    await waitFor(() => expect(result.current.isErrorItens).toBe(true));
  });
});

describe("useConciliacao.createConciliacao", () => {
  it("grava com o usuario logado, seleciona a nova e avisa", async () => {
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.createConciliacao.mutateAsync({
        tipo: "faturas_entregas",
        nome: "Fevereiro",
      });
    });

    const [ops] = achar("conciliacoes", "insert");
    expect(ops[0].args[0]).toEqual({
      tipo: "faturas_entregas",
      nome: "Fevereiro",
      descricao: null,
      periodo_inicio: null,
      periodo_fim: null,
      created_by: "u1",
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Conciliação criada!");
    await waitFor(() =>
      expect(result.current.selectedConciliacao).toMatchObject({ id: "novo" }),
    );
  });

  it("erro do banco vira toast de erro e nao seleciona nada", async () => {
    mocks.handler = (table, ops) =>
      tipo(ops) === "insert"
        ? { data: null, error: { message: "duplicado" } }
        : {};
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.createConciliacao
        .mutateAsync({ tipo: "pagamentos_notas", nome: "X" })
        .catch(() => undefined);
    });

    expect(mocks.toastError).toHaveBeenCalledWith("Erro: duplicado");
    expect(result.current.selectedConciliacao).toBeNull();
  });

  it("modulo desligado nas configuracoes bloqueia a gravacao", async () => {
    mocks.flags = {
      flags: [{ key: "financial_reconciliation_enabled", is_enabled: false }],
      isLoading: false,
    };
    const { result } = renderHookWithQuery(() => useConciliacao());
    expect(result.current.conciliacaoAtiva).toBe(false);

    await act(async () => {
      await result.current.createConciliacao
        .mutateAsync({ tipo: "faturas_entregas", nome: "X" })
        .catch(() => undefined);
    });

    expect(achar("conciliacoes", "insert")).toHaveLength(0);
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Erro: Conciliação financeira desativada nas configurações",
    );
  });

  it("enquanto as flags carregam tambem nao grava", async () => {
    mocks.flags = { flags: [], isLoading: true };
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.createConciliacao
        .mutateAsync({ tipo: "faturas_entregas", nome: "X" })
        .catch(() => undefined);
    });

    expect(achar("conciliacoes", "insert")).toHaveLength(0);
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Erro: Verificando se a conciliação está ativa",
    );
  });
});

describe("useConciliacao.importFile", () => {
  const arquivo = new File(["x"], "extrato.xlsx");

  it("importa as linhas, atualiza totais e passa a conciliacao para em_andamento", async () => {
    mocks.readSheetRows.mockResolvedValueOnce([
      { numero: "NF-1", valor: "100,50", transportadora: "Rapido" },
      { referencia: "NF-2", valor: 20 },
    ]);
    const { result } = renderHookWithQuery(() => useConciliacao());

    await act(async () => {
      await result.current.importFile(arquivo, "c1");
    });

    const [insertOps] = achar("conciliacao_itens_importados", "insert");
    const itens = insertOps[0].args[0] as Array<Record<string, unknown>>;
    expect(itens).toHaveLength(2);
    expect(itens[0]).toMatchObject({
      conciliacao_id: "c1",
      linha_arquivo: 2,
      referencia_externa: "NF-1",
      valor: 100.5,
      transportadora_nome: "Rapido",
      status: "pendente",
    });
    expect(itens[1]).toMatchObject({ linha_arquivo: 3, valor: 20 });

    const [updateOps] = achar("conciliacoes", "update");
    expect(updateOps[0].args[0]).toEqual({
      total_itens_importados: 2,
      valor_total_importado: 120.5,
      status: "em_andamento",
    });
    expect(updateOps).toContainEqual({ m: "eq", args: ["id", "c1"] });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("2 itens importados!");
  });

  it("arquivo vazio avisa o usuario e rejeita sem gravar", async () => {
    mocks.readSheetRows.mockResolvedValueOnce([]);
    const { result } = renderHookWithQuery(() => useConciliacao());

    await expect(result.current.importFile(arquivo, "c1")).rejects.toThrow(
      "Arquivo vazio",
    );

    expect(mocks.toastError).toHaveBeenCalledWith(
      "Arquivo vazio ou formato inválido",
    );
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Erro ao importar: Arquivo vazio",
    );
    expect(achar("conciliacao_itens_importados", "insert")).toHaveLength(0);
  });

  it("erro ao inserir os itens interrompe antes de atualizar totais", async () => {
    mocks.readSheetRows.mockResolvedValueOnce([{ numero: "A", valor: 1 }]);
    mocks.handler = (table, ops) =>
      tipo(ops) === "insert" && table === "conciliacao_itens_importados"
        ? { error: { message: "violacao" } }
        : {};
    const { result } = renderHookWithQuery(() => useConciliacao());

    await expect(
      result.current.importFile(arquivo, "c1"),
    ).rejects.toMatchObject({ message: "violacao" });

    expect(mocks.toastError).toHaveBeenCalledWith("Erro ao importar: violacao");
    expect(achar("conciliacoes", "update")).toHaveLength(0);
  });

  it("modulo desligado rejeita a importacao sem ler o arquivo", async () => {
    mocks.flags = {
      flags: [{ key: "financial_reconciliation_enabled", is_enabled: false }],
      isLoading: false,
    };
    const { result } = renderHookWithQuery(() => useConciliacao());
    await expect(result.current.importFile(arquivo, "c1")).rejects.toThrow(
      "Conciliação financeira desativada nas configurações",
    );
    expect(mocks.readSheetRows).not.toHaveBeenCalled();
  });
});
