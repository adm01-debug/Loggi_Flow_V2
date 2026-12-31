import { act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHookWithQuery } from "@/test/renderWithQuery";

type Resultado = {
  data?: unknown;
  error: { message: string } | null;
  count?: number | null;
};

const mocks = vi.hoisted(() => ({
  resultado: { data: [], error: null } as {
    data?: unknown;
    error: { message: string } | null;
    count?: number | null;
  },
  from: vi.fn(),
  chamadas: [] as { metodo: string; args: unknown[] }[],
  toastOk: vi.fn(),
  toastErro: vi.fn(),
  toastAviso: vi.fn(),
  usuario: { id: "u-logado" } as { id: string } | null,
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastOk,
    error: mocks.toastErro,
    warning: mocks.toastAviso,
  },
}));

vi.mock("@/integrations/supabase/client", () => {
  const metodos = [
    "select",
    "insert",
    "update",
    "eq",
    "is",
    "order",
    "limit",
    "single",
  ];
  const criarChain = () => {
    const chain: Record<string, unknown> = {};
    for (const metodo of metodos) {
      chain[metodo] = (...args: unknown[]) => {
        mocks.chamadas.push({ metodo, args });
        return chain;
      };
    }
    chain.then = (
      ok: (v: Resultado) => unknown,
      ko?: (e: unknown) => unknown,
    ) => Promise.resolve(mocks.resultado).then(ok, ko);
    return chain;
  };
  return {
    supabase: {
      auth: {
        getUser: async () => ({ data: { user: mocks.usuario } }),
      },
      from: (tabela: string) => {
        mocks.from(tabela);
        return criarChain();
      },
    },
  };
});

import {
  useLogisticaReversaReal,
  useVinculosReversa,
} from "./useLogisticaReversaReal";

const chamadasDe = (metodo: string) =>
  mocks.chamadas.filter((c) => c.metodo === metodo).map((c) => c.args);

describe("useVinculosReversa", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.chamadas.length = 0;
    mocks.resultado = { data: [], error: null };
  });

  it("desabilitado nao consulta nada", () => {
    const { result } = renderHookWithQuery(() => useVinculosReversa(false));
    expect(mocks.from).not.toHaveBeenCalled();
    expect(result.current.clientes.fetchStatus).toBe("idle");
    expect(result.current.entregas.fetchStatus).toBe("idle");
  });

  it("habilitado carrega clientes e entregas ativos ordenados", async () => {
    mocks.resultado = {
      data: [{ id: "x", razao_social: "Acme", nome_fantasia: null }],
      error: null,
    };
    const { result } = renderHookWithQuery(() => useVinculosReversa(true));
    await waitFor(() => {
      expect(result.current.clientes.isSuccess).toBe(true);
      expect(result.current.entregas.isSuccess).toBe(true);
    });

    expect(mocks.from).toHaveBeenCalledWith("clientes");
    expect(mocks.from).toHaveBeenCalledWith("entregas");
    expect(chamadasDe("select")).toContainEqual([
      "id, razao_social, nome_fantasia",
    ]);
    expect(chamadasDe("select")).toContainEqual([
      "id, numero_entrega, codigo_rastreamento, cliente_id",
    ]);
    expect(chamadasDe("is")).toEqual([
      ["deleted_at", null],
      ["deleted_at", null],
    ]);
    expect(chamadasDe("order")).toContainEqual([
      "razao_social",
      { ascending: true },
    ]);
    expect(chamadasDe("order")).toContainEqual([
      "created_at",
      { ascending: false },
    ]);
    expect(chamadasDe("limit")).toEqual([[1000], [1000]]);
    expect(result.current.clientes.data).toEqual(mocks.resultado.data);
  });

  it("data nula vira lista vazia", async () => {
    mocks.resultado = { data: null, error: null };
    const { result } = renderHookWithQuery(() => useVinculosReversa(true));
    await waitFor(() => {
      expect(result.current.clientes.isSuccess).toBe(true);
      expect(result.current.entregas.isSuccess).toBe(true);
    });
    expect(result.current.clientes.data).toEqual([]);
    expect(result.current.entregas.data).toEqual([]);
  });

  it("erro do banco coloca as duas consultas em erro", async () => {
    mocks.resultado = { data: null, error: { message: "sem permissao" } };
    const { result } = renderHookWithQuery(() => useVinculosReversa(true));
    await waitFor(() => {
      expect(result.current.clientes.isError).toBe(true);
      expect(result.current.entregas.isError).toBe(true);
    });
  });
});

describe("useLogisticaReversaReal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.chamadas.length = 0;
    mocks.resultado = { data: [], error: null };
  });

  it("list busca logistica_reversa com joins, mais recentes primeiro", async () => {
    const linhas = [{ id: "r1", motivo: "Avaria" }];
    mocks.resultado = { data: linhas, error: null };
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    expect(mocks.from).toHaveBeenCalledWith("logistica_reversa");
    expect(String(chamadasDe("select")[0][0])).toContain(
      "clientes (razao_social)",
    );
    expect(String(chamadasDe("select")[0][0])).toContain(
      "entregas (id, codigo_rastreamento",
    );
    expect(chamadasDe("order")[0]).toEqual([
      "created_at",
      { ascending: false },
    ]);
    expect(result.current.list.data).toEqual(linhas);
  });

  it("list expoe erro do banco", async () => {
    mocks.resultado = { data: null, error: { message: "boom" } };
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await waitFor(() => expect(result.current.list.isError).toBe(true));
  });

  it("create insere o item, avisa sucesso e invalida a lista", async () => {
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    mocks.resultado = { data: { id: "novo" }, error: null };

    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.create.mutateAsync({ motivo: "Avaria" });
    });

    expect(retorno).toEqual({ id: "novo" });
    // O gatilho da alcada exige created_by = auth.uid() para quem nao e admin.
    expect(chamadasDe("insert")).toEqual([
      [[{ motivo: "Avaria", created_by: "u-logado" }]],
    ]);
    expect(mocks.toastOk).toHaveBeenCalledWith(
      "Solicitação de logística reversa criada com sucesso!",
    );
  });

  it("sem sessao, create grava created_by nulo (o banco recusa pela alcada)", async () => {
    mocks.usuario = null;
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    mocks.resultado = { data: null, error: { message: "sem_alcada" } };

    await act(async () => {
      await result.current.create
        .mutateAsync({ motivo: "Avaria" })
        .catch(() => undefined);
    });

    expect(chamadasDe("insert")).toEqual([
      [[{ motivo: "Avaria", created_by: null }]],
    ]);
    expect(mocks.toastOk).not.toHaveBeenCalled();
    mocks.usuario = { id: "u-logado" };
  });

  it("create com erro avisa falha e nao mostra sucesso", async () => {
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    mocks.resultado = { data: null, error: { message: "violacao" } };

    await act(async () => {
      await result.current.create
        .mutateAsync({ motivo: "Avaria" })
        .catch(() => undefined);
    });

    expect(mocks.toastErro).toHaveBeenCalledTimes(1);
    expect(mocks.toastErro.mock.calls[0][0]).toContain("criar a solicitação");
    expect(mocks.toastOk).not.toHaveBeenCalled();
  });

  it.each([
    { nome: "gravado", count: 1, avisos: 0 },
    { nome: "recusado", count: 0, avisos: 1 },
  ])(
    "create com estorno abre sem dinheiro e grava o valor depois ($nome)",
    async ({ count, avisos }) => {
      const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
      await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
      mocks.resultado = { data: { id: "novo" }, error: null, count };

      await act(async () => {
        await result.current.create.mutateAsync({
          motivo: "Avaria",
          valor_estorno: 150,
        });
      });

      expect(chamadasDe("insert")).toEqual([
        [[{ motivo: "Avaria", created_by: "u-logado" }]],
      ]);
      expect(chamadasDe("update")).toEqual([
        [{ valor_estorno: 150 }, { count: "exact" }],
      ]);
      expect(chamadasDe("eq")).toContainEqual(["id", "novo"]);
      expect(mocks.toastAviso).toHaveBeenCalledTimes(avisos);
    },
  );

  it("update com erro mostra a mensagem do banco", async () => {
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    mocks.resultado = { error: { message: "linha travada" }, count: null };

    await act(async () => {
      await result.current.update
        .mutateAsync({
          id: "r1",
          dados: {
            motivo: "Avaria",
            descricao_detalhada: null,
            prioridade: "media",
            codigo_rastreio_reverso: null,
            cliente_id: null,
            entrega_id: null,
            valor_estorno: null,
          },
        })
        .catch(() => undefined);
    });

    expect(mocks.toastErro).toHaveBeenCalledWith(expect.stringContaining("linha travada"));
    expect(mocks.toastOk).not.toHaveBeenCalled();
  });

  it("update com zero linhas afetadas avisa que nada foi alterado", async () => {
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    mocks.resultado = { error: null, count: 0 };

    await act(async () => {
      await result.current.update
        .mutateAsync({
          id: "r1",
          dados: {
            motivo: "Avaria",
            descricao_detalhada: null,
            prioridade: "media",
            codigo_rastreio_reverso: null,
            cliente_id: null,
            entrega_id: null,
            valor_estorno: null,
          },
        })
        .catch(() => undefined);
    });

    expect(mocks.toastOk).not.toHaveBeenCalled();
    expect(String(mocks.toastErro.mock.calls[0][0])).toContain(
      "Editar a solicitação de logística reversa: nada foi alterado",
    );
  });

  it("updateStatus grava o novo status filtrando pelo id", async () => {
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    mocks.resultado = { data: { id: "r1", status: "aprovado" }, error: null };

    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.updateStatus.mutateAsync({
        id: "r1",
        status: "aprovado",
      });
    });

    expect(retorno).toEqual({ id: "r1", status: "aprovado" });
    expect(chamadasDe("update")[0][0]).toMatchObject({ status: "aprovado" });
    expect(chamadasDe("eq")).toContainEqual(["id", "r1"]);
    expect(mocks.toastOk).toHaveBeenCalledWith(
      "Status atualizado com sucesso!",
    );
  });

  it("updateStatus com erro rejeita a mutacao sem avisar sucesso", async () => {
    const { result } = renderHookWithQuery(() => useLogisticaReversaReal());
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    mocks.resultado = { data: null, error: { message: "negado" } };

    await act(async () => {
      await result.current.updateStatus
        .mutateAsync({ id: "r1", status: "recebido" })
        .catch(() => undefined);
    });

    await waitFor(() => expect(result.current.updateStatus.isError).toBe(true));
    expect(mocks.toastOk).not.toHaveBeenCalled();
  });
});
