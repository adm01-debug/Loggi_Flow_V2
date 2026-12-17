import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  useAcaoDoBarramento,
  useEntradasPendentes,
  useEntregasDeEventos,
  useFalhasDePublicacao,
  useFilaDeEventos,
} from "./useBarramentoEventos";

/**
 * Medido em 2026-12-17: `outbox_entregas`, `evento_inbox`,
 * `evento_publicacao_falha` e a view `evento_fila_saude` não tinham leitor
 * nenhum em `src/`. Estes testes fecham o contrato de leitura (colunas, filtro e
 * ordem) e o da ação, que precisa passar pela edge `eventos-admin` porque as
 * RPCs são `service_role`.
 */

const estado = vi.hoisted(() => ({
  tabelas: [] as string[],
  filtros: [] as string[],
  invocacoes: [] as { nome: string; body: unknown }[],
  respostaInvoke: {
    data: {
      success: true,
      error: undefined as string | undefined,
      data: { rpc: "eventos_reenfileirar", resultado: 2 as number | boolean },
    },
    error: null as unknown,
  },
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: (colunas: string) => Chain;
    in: (coluna: string, valores: string[]) => Chain;
    is: (coluna: string, valor: null) => Chain;
    order: (coluna: string, opcoes?: { ascending?: boolean }) => Chain;
    limit: (n: number) => Chain;
    then: (
      aceitar: (valor: unknown) => unknown,
      recusar?: (erro: unknown) => unknown,
    ) => Promise<unknown>;
  }

  const DADOS: Record<string, unknown[]> = {
    evento_fila_saude: [
      {
        destino: "promo_gifts",
        ativo: true,
        pendentes: 3,
        com_erro: "1",
        mortos: 0,
        sem_destino: 2,
        idade_minutos: "12.50",
      },
    ],
    outbox_entregas: [
      {
        evento_id: "6d1a4f2e-9c3b-4a58-8f21-0b7e5c9d1234",
        destino: "promo_gifts",
        status: "erro",
        tentativas: 4,
        proxima_tentativa_em: "2026-12-17T03:00:00Z",
        ultimo_erro: "502 Bad Gateway",
        entregue_em: null,
        outbox: {
          tipo: "entrega.criada",
          origem: "loggi",
          ocorrido_em: "2026-12-17T02:00:00Z",
        },
      },
    ],
    evento_inbox: [
      {
        evento_id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        tipo: "coleta.autorizada",
        origem: "champions",
        ocorrido_em: "2026-12-17T01:00:00Z",
        recebido_em: "2026-12-17T01:00:05Z",
      },
    ],
    evento_publicacao_falha: [
      {
        id: 7,
        evento_id: null,
        tipo: "entrega.criada",
        chave_negocio: "NF-123",
        origem: "loggi",
        motivo: "sem_destino",
        criado_em: "2026-12-17T02:30:00Z",
      },
    ],
    evento_destinos: [],
  };

  const criarChain = (tabela: string): Chain => {
    const chain: Chain = {
      select: () => chain,
      in: (coluna, valores) => {
        estado.filtros.push(`${tabela}.${coluna} in ${valores.join("|")}`);
        return chain;
      },
      is: (coluna) => {
        estado.filtros.push(`${tabela}.${coluna} is null`);
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      then: (aceitar) =>
        Promise.resolve(
          aceitar({ data: DADOS[tabela] ?? [], error: null }),
        ) as Promise<unknown>,
    };
    return chain;
  };

  return {
    supabase: {
      from: (tabela: string) => {
        estado.tabelas.push(tabela);
        return criarChain(tabela);
      },
      functions: {
        invoke: (nome: string, opcoes: { body: unknown }) => {
          estado.invocacoes.push({ nome, body: opcoes.body });
          return Promise.resolve(estado.respostaInvoke);
        },
      },
    },
  };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  estado.tabelas = [];
  estado.filtros = [];
  estado.invocacoes = [];
  estado.respostaInvoke = {
    data: {
      success: true,
      error: undefined,
      data: { rpc: "eventos_reenfileirar", resultado: 2 },
    },
    error: null,
  };
});

describe("useFilaDeEventos", () => {
  it("lê a view evento_fila_saude e converte os contadores numéricos", async () => {
    const { result } = renderHookWithQuery(() => useFilaDeEventos());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(estado.tabelas).toContain("evento_fila_saude");
    expect(result.current.data).toEqual([
      {
        destino: "promo_gifts",
        ativo: true,
        pendentes: 3,
        comErro: 1,
        mortos: 0,
        semDestino: 2,
        idadeMinutos: 12.5,
      },
    ]);
  });
});

describe("useEntregasDeEventos", () => {
  it("filtra pelos status travados e embute tipo/origem da outbox", async () => {
    const { result } = renderHookWithQuery(() => useEntregasDeEventos());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(estado.filtros).toContain(
      "outbox_entregas.status in pendente|enviando|erro|morto",
    );
    expect(result.current.data?.[0]).toMatchObject({
      destino: "promo_gifts",
      status: "erro",
      tentativas: 4,
      tipo: "entrega.criada",
      origem: "loggi",
      ultimoErro: "502 Bad Gateway",
    });
  });

  it("aceita a outbox embutida como lista (PostgREST pode devolver array)", async () => {
    const { result } = renderHookWithQuery(() =>
      useEntregasDeEventos(["erro"]),
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.filtros).toContain("outbox_entregas.status in erro");
  });
});

describe("useEntradasPendentes", () => {
  it("lê só o que não tem processado_em", async () => {
    const { result } = renderHookWithQuery(() => useEntradasPendentes());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(estado.filtros).toContain("evento_inbox.processado_em is null");
    expect(result.current.data?.[0].tipo).toBe("coleta.autorizada");
  });
});

describe("useFalhasDePublicacao", () => {
  it("expõe o motivo da falha", async () => {
    const { result } = renderHookWithQuery(() => useFalhasDePublicacao());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.[0]).toMatchObject({
      id: 7,
      motivo: "sem_destino",
      chaveNegocio: "NF-123",
    });
  });
});

describe("useAcaoDoBarramento", () => {
  it("chama a edge eventos-admin com o corpo da ação e devolve o total afetado", async () => {
    const { result } = renderHookWithQuery(() => useAcaoDoBarramento());

    result.current.mutate({
      acao: "reenfileirar",
      evento_id: "6d1a4f2e-9c3b-4a58-8f21-0b7e5c9d1234",
      destino: "promo_gifts",
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.invocacoes).toEqual([
      {
        nome: "eventos-admin",
        body: {
          acao: "reenfileirar",
          evento_id: "6d1a4f2e-9c3b-4a58-8f21-0b7e5c9d1234",
          destino: "promo_gifts",
        },
      },
    ]);
    expect(result.current.data).toBe(2);
  });

  it("trata o booleano das RPCs que devolvem true/false", async () => {
    estado.respostaInvoke = {
      data: {
        success: true,
        error: undefined,
        data: { rpc: "eventos_reprocessar_entrada", resultado: true },
      },
      error: null,
    };
    const { result } = renderHookWithQuery(() => useAcaoDoBarramento());

    result.current.mutate({
      acao: "reprocessar_entrada",
      evento_id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe(1);
  });

  it("falha quando a edge recusa a ação", async () => {
    estado.respostaInvoke = {
      data: {
        success: false,
        error: "FORBIDDEN",
        data: { rpc: "loggi_reprocessar_inbox", resultado: 0 },
      },
      error: null,
    };
    const { result } = renderHookWithQuery(() => useAcaoDoBarramento());

    result.current.mutate({ acao: "reprocessar_inbox", limite: 10 });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe("FORBIDDEN");
  });
});
