import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import { toast } from "sonner";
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
 * nenhum em `src/`. Medido no mesmo snapshot: as cinco tabelas e a view só têm
 * grant para `service_role`, então leitura e ação passam as duas pela edge
 * `eventos-admin`. Estes testes fecham o corpo mandado para a edge (painel e
 * filtro) e a conversão das linhas que ela devolve.
 */

const estado = vi.hoisted(() => ({
  invocacoes: [] as { nome: string; body: Record<string, unknown> }[],
  /** Quando preenchido, substitui a resposta padrão da próxima invocação. */
  respostaInvoke: null as { data: unknown; error: unknown } | null,
}));

vi.mock("@/integrations/supabase/client", () => {
  const LINHAS: Record<string, unknown[]> = {
    fila: [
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
    entregas: [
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
    entradas: [
      {
        evento_id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        tipo: "coleta.autorizada",
        origem: "champions",
        ocorrido_em: "2026-12-17T01:00:00Z",
        recebido_em: "2026-12-17T01:00:05Z",
      },
    ],
    falhas: [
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
    destinos: [],
  };

  return {
    supabase: {
      functions: {
        invoke: (nome: string, opcoes: { body: Record<string, unknown> }) => {
          estado.invocacoes.push({ nome, body: opcoes.body });
          if (estado.respostaInvoke) {
            return Promise.resolve(estado.respostaInvoke);
          }
          const acao = String(opcoes.body.acao);
          if (acao in LINHAS) {
            return Promise.resolve({
              data: {
                success: true,
                data: { painel: acao, linhas: LINHAS[acao] },
              },
              error: null,
            });
          }
          return Promise.resolve({
            data: {
              success: true,
              data: { rpc: "eventos_reenfileirar", resultado: 2 },
            },
            error: null,
          });
        },
      },
    },
  };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  estado.invocacoes = [];
  estado.respostaInvoke = null;
});

/** Corpo que a edge recebeu para um painel. */
const corpoDe = (acao: string) =>
  estado.invocacoes.find((i) => i.body.acao === acao)?.body;

describe("useFilaDeEventos", () => {
  it("lê a view evento_fila_saude e converte os contadores numéricos", async () => {
    const { result } = renderHookWithQuery(() => useFilaDeEventos());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(corpoDe("fila")).toEqual({ acao: "fila" });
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

    expect(corpoDe("entregas")).toEqual({
      acao: "entregas",
      status: ["pendente", "enviando", "erro", "morto"],
    });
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
    expect(corpoDe("entregas")).toEqual({ acao: "entregas", status: ["erro"] });
  });
});

describe("useEntradasPendentes", () => {
  it("lê só o que não tem processado_em", async () => {
    const { result } = renderHookWithQuery(() => useEntradasPendentes());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(corpoDe("entradas")).toEqual({ acao: "entradas" });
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

  it("conta o teste de rota enfileirado e ignora o destino desligado", async () => {
    estado.respostaInvoke = {
      data: {
        success: true,
        data: {
          rpc: "eventos_rota_testar",
          resultado: [
            { destino: "estoki.inbox", resultado: "em_andamento" },
            { destino: "desligado.inbox", resultado: "desligado" },
          ],
        },
      },
      error: null,
    };
    const { result } = renderHookWithQuery(() => useAcaoDoBarramento());

    result.current.mutate({ acao: "testar_rota", destino: "estoki.inbox" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe(1);
    expect(toast.success).toHaveBeenCalledWith(
      "Teste de rota na fila de envio",
    );
  });

  it("falha quando a edge recusa a ação", async () => {
    estado.respostaInvoke = {
      data: { success: false, error: "FORBIDDEN" },
      error: null,
    };
    const { result } = renderHookWithQuery(() => useAcaoDoBarramento());

    result.current.mutate({ acao: "reprocessar_inbox", limite: 10 });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe("FORBIDDEN");
  });
});
