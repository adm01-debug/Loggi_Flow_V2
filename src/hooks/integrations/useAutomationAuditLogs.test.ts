import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  useAutomationAuditLogs,
  identificadoresDoPayload,
} from "./useAutomationAuditLogs";

/**
 * `carrier-webhook-receiver` grava em `automation_audit_logs` e logo depois muda
 * `entregas.status`; nenhuma tela lia a tabela. Estes testes fecham o contrato de
 * leitura: filtro de falha no servidor, paginação por faixa, ordenação estável,
 * resultado derivado (o `status` não tem enum no banco) e — o ponto de LGPD — o
 * payload cru nunca sai do hook.
 */

interface Registro {
  tabela: string;
  head: boolean;
  neq: string[];
  order: string[];
  range: [number, number] | null;
}

const estado = vi.hoisted(() => ({
  registros: [] as Registro[],
  pagina: {
    data: [] as unknown[] | null,
    count: 0 as number | null,
    error: null as unknown,
  },
  contagem: { data: null as unknown, count: 0, error: null as unknown },
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: (colunas: string, opcoes?: { head?: boolean }) => Chain;
    neq: (coluna: string, valor: string) => Chain;
    order: (coluna: string, opcoes?: { ascending?: boolean }) => Chain;
    range: (de: number, ate: number) => Chain;
    then: (
      aceitar: (valor: unknown) => unknown,
      recusar?: (erro: unknown) => unknown,
    ) => Promise<unknown>;
  }
  const criarChain = (tabela: string): Chain => {
    const registro: Registro = {
      tabela,
      head: false,
      neq: [],
      order: [],
      range: null,
    };
    estado.registros.push(registro);
    const chain: Chain = {
      select: (_colunas, opcoes) => {
        registro.head = opcoes?.head === true;
        return chain;
      },
      neq: (coluna, valor) => {
        registro.neq.push(`${coluna}=${valor}`);
        return chain;
      },
      order: (coluna) => {
        registro.order.push(coluna);
        return chain;
      },
      range: (de, ate) => {
        registro.range = [de, ate];
        return chain;
      },
      then: (aceitar, recusar) =>
        Promise.resolve(registro.head ? estado.contagem : estado.pagina).then(
          aceitar,
          recusar,
        ),
    };
    return chain;
  };
  return { supabase: { from: (tabela: string) => criarChain(tabela) } };
});

function linha(extra: Partial<Record<string, unknown>> = {}) {
  return {
    id: "log-1",
    rule_id: null,
    entity_type: null,
    entity_id: null,
    action_taken: "carrier_webhook_validated",
    payload: {
      carrier_id: "rodonaves",
      event_type: "entregue",
      tracking_code: "RTE-123",
      recebedor: "Maria Souza",
    },
    status: "success",
    error_message: null,
    execution_time_ms: 42,
    created_at: "2026-12-01T10:00:00Z",
    ...extra,
  };
}

beforeEach(() => {
  estado.registros = [];
  estado.pagina = { data: [], count: 0, error: null };
  estado.contagem = { data: null, count: 0, error: null };
});

/** Registro da consulta da página (as de contagem usam head: true). */
function consultaDaPagina() {
  return estado.registros.find((registro) => !registro.head);
}

describe("identificadoresDoPayload", () => {
  it("extrai só identificadores e descarta dado pessoal do payload", () => {
    expect(
      identificadoresDoPayload({
        carrier_id: "lalamove",
        event_type: "em_transito",
        codigo_rastreamento: "LLM-9",
        recebedor: "Joao da Silva",
        cpf: "000.000.000-00",
      }),
    ).toEqual({
      transportadora: "lalamove",
      evento: "em_transito",
      rastreio: "LLM-9",
    });
  });

  it("cai para status e numero_entrega quando os campos preferidos faltam", () => {
    expect(
      identificadoresDoPayload({ status: "ocorrencia", numero_entrega: 4321 }),
    ).toEqual({
      transportadora: null,
      evento: "ocorrencia",
      rastreio: "4321",
    });
  });

  it("não quebra com payload ausente ou de outro tipo", () => {
    const vazio = { transportadora: null, evento: null, rastreio: null };
    expect(identificadoresDoPayload(null)).toEqual(vazio);
    expect(identificadoresDoPayload("texto solto")).toEqual(vazio);
  });
});

describe("useAutomationAuditLogs", () => {
  it("abre em 'todas' e não aplica filtro de falha no servidor", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useAutomationAuditLogs());

    await waitFor(() => expect(result.current.acoes).toHaveLength(1));
    const consulta = consultaDaPagina();
    expect(consulta?.tabela).toBe("automation_audit_logs");
    expect(consulta?.neq).toEqual([]);
  });

  it("no filtro 'falhas' exclui status de sucesso no servidor", async () => {
    estado.pagina = {
      data: [linha({ status: "error" })],
      count: 1,
      error: null,
    };
    const { result } = renderHookWithQuery(() =>
      useAutomationAuditLogs("falhas"),
    );

    await waitFor(() => expect(result.current.acoes).toHaveLength(1));
    expect(consultaDaPagina()?.neq).toEqual(["status=success"]);
  });

  it("pagina por faixa com ordenação estável (created_at + id)", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() =>
      useAutomationAuditLogs("todas", 10),
    );

    await waitFor(() => expect(result.current.acoes).toHaveLength(1));
    const consulta = consultaDaPagina();
    expect(consulta?.range).toEqual([0, 9]);
    expect(consulta?.order).toEqual(["created_at", "id"]);
  });

  it("não devolve o payload cru, só os identificadores", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useAutomationAuditLogs());

    await waitFor(() => expect(result.current.acoes).toHaveLength(1));
    const acao = result.current.acoes[0];
    expect(acao.transportadora).toBe("rodonaves");
    expect(acao.evento).toBe("entregue");
    expect(acao.rastreio).toBe("RTE-123");
    expect(JSON.stringify(acao)).not.toContain("Maria Souza");
    expect(acao).not.toHaveProperty("payload");
  });

  it("marca ok só quando o status é success e não há error_message", async () => {
    estado.pagina = {
      data: [
        linha({ id: "ok" }),
        linha({ id: "com-erro", error_message: "entrega não encontrada" }),
        linha({ id: "outro-status", status: "partial" }),
      ],
      count: 3,
      error: null,
    };
    const { result } = renderHookWithQuery(() => useAutomationAuditLogs());

    await waitFor(() => expect(result.current.acoes).toHaveLength(3));
    expect(result.current.acoes[0].ok).toBe(true);
    expect(result.current.acoes[1].ok).toBe(false);
    expect(result.current.acoes[1].erro).toBe("entrega não encontrada");
    expect(result.current.acoes[2].ok).toBe(false);
    expect(result.current.acoes[2].status).toBe("partial");
  });

  it("sinaliza contagensFalhou em vez de mostrar zero quando a contagem quebra", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    estado.contagem = {
      data: null,
      count: 0,
      error: new Error("contagem recusada"),
    };
    const { result } = renderHookWithQuery(() => useAutomationAuditLogs());

    await waitFor(() => expect(result.current.contagensFalhou).toBe(true));
    expect(result.current.acoes).toHaveLength(1);
  });
});
