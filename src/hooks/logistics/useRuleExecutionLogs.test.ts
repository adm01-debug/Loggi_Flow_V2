import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import { useRuleExecutionLogs, interpretarAcoes } from "./useRuleExecutionLogs";

/**
 * Ficha docs/pendencias/06-01-motor-regras.md, item 4: o motor gravava acerto e erro em
 * `rule_execution_logs` e nenhuma tela lia. Estes testes fecham o contrato de leitura:
 * filtro de falha no servidor, paginacao por faixa, ordenacao estavel e o resultado
 * derivado (o banco nao tem coluna de sucesso).
 */

interface Registro {
  tabela: string;
  head: boolean;
  not: string[];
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
    not: (coluna: string, operador: string, valor: string) => Chain;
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
      not: [],
      order: [],
      range: null,
    };
    estado.registros.push(registro);
    const chain: Chain = {
      select: (_colunas, opcoes) => {
        registro.head = opcoes?.head === true;
        return chain;
      },
      not: (coluna, operador, valor) => {
        registro.not.push(`${coluna}=${operador}.${valor}`);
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
    rule_id: "regra-1",
    entity_type: "entrega",
    entity_id: "ENT-9",
    trigger_event: "on_status_change",
    conditions_met: true,
    actions_executed: { executadas: [], falhas: [] },
    execution_time_ms: 42,
    error_message: null,
    created_at: "2026-12-01T10:00:00Z",
    business_rules: { name: "Avisar atraso" },
    ...extra,
  };
}

beforeEach(() => {
  estado.registros = [];
  estado.pagina = { data: [], count: 0, error: null };
  estado.contagem = { data: null, count: 0, error: null };
});

/** Registro da consulta da pagina (as de contagem usam head: true). */
function consultaDaPagina() {
  return estado.registros.find((registro) => !registro.head);
}

describe("useRuleExecutionLogs", () => {
  it("abre em 'somente falhas' e filtra no servidor por actions_executed.falhas", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useRuleExecutionLogs());

    await waitFor(() => expect(result.current.execucoes).toHaveLength(1));
    const consulta = consultaDaPagina();
    expect(consulta?.tabela).toBe("rule_execution_logs");
    expect(consulta?.not).toEqual(["actions_executed->>falhas=eq.[]"]);
  });

  it("pagina por faixa com ordenacao estavel (created_at + id)", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() =>
      useRuleExecutionLogs("falhas", 10),
    );

    await waitFor(() => expect(result.current.execucoes).toHaveLength(1));
    const consulta = consultaDaPagina();
    expect(consulta?.range).toEqual([0, 9]);
    expect(consulta?.order).toEqual(["created_at", "id"]);
  });

  it("no filtro 'todas' nao aplica o filtro de falha", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useRuleExecutionLogs("todos"));

    await waitFor(() => expect(result.current.execucoes).toHaveLength(1));
    expect(consultaDaPagina()?.not).toEqual([]);
  });

  it("deriva 'parcial' quando parte das acoes falhou", async () => {
    estado.pagina = {
      data: [
        linha({
          actions_executed: {
            executadas: [{ id: "a1", type: "send_notification", config: {} }],
            falhas: [{ type: "send_email", error: "sem destinatario" }],
          },
        }),
      ],
      count: 1,
      error: null,
    };
    const { result } = renderHookWithQuery(() => useRuleExecutionLogs());

    await waitFor(() => expect(result.current.execucoes).toHaveLength(1));
    const execucao = result.current.execucoes[0];
    expect(execucao.resultado).toBe("parcial");
    expect(execucao.executadas).toEqual(["send_notification"]);
    expect(execucao.falhas).toEqual([
      { type: "send_email", error: "sem destinatario" },
    ]);
    expect(execucao.regraNome).toBe("Avisar atraso");
  });

  it("deriva 'falha' quando nada rodou e 'sucesso' quando nao houve erro", async () => {
    estado.pagina = {
      data: [
        linha({
          id: "log-falha",
          actions_executed: {
            executadas: [],
            falhas: [{ type: "add_tag", error: "sem implementacao" }],
          },
        }),
        linha({
          id: "log-ok",
          actions_executed: {
            executadas: [{ id: "a1", type: "change_status", config: {} }],
            falhas: [],
          },
        }),
      ],
      count: 2,
      error: null,
    };
    const { result } = renderHookWithQuery(() => useRuleExecutionLogs());

    await waitFor(() => expect(result.current.execucoes).toHaveLength(2));
    expect(result.current.execucoes[0].resultado).toBe("falha");
    expect(result.current.execucoes[1].resultado).toBe("sucesso");
  });

  it("usa error_message como falha mesmo sem lista de falhas", async () => {
    estado.pagina = {
      data: [linha({ error_message: "insert recusado pela RLS" })],
      count: 1,
      error: null,
    };
    const { result } = renderHookWithQuery(() => useRuleExecutionLogs());

    await waitFor(() => expect(result.current.execucoes).toHaveLength(1));
    expect(result.current.execucoes[0].resultado).toBe("falha");
    expect(result.current.execucoes[0].erro).toBe("insert recusado pela RLS");
  });

  it("marca 'regra removida' quando o join nao traz nome", async () => {
    estado.pagina = {
      data: [linha({ rule_id: null, business_rules: null })],
      count: 1,
      error: null,
    };
    const { result } = renderHookWithQuery(() => useRuleExecutionLogs());

    await waitFor(() => expect(result.current.execucoes).toHaveLength(1));
    expect(result.current.execucoes[0].regraNome).toBeNull();
  });

  it("erro do servidor vira estado de erro, nao lista vazia silenciosa", async () => {
    estado.pagina = {
      data: null,
      count: null,
      error: { message: "permission denied" },
    };
    const { result } = renderHookWithQuery(() => useRuleExecutionLogs());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.execucoes).toEqual([]);
  });

  it("conta total e falhas no servidor, nao na pagina", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    estado.contagem = { data: null, count: 7, error: null };
    const { result } = renderHookWithQuery(() => useRuleExecutionLogs());

    await waitFor(() => expect(result.current.contagens.total).toBe(7));
    expect(result.current.contagens.falhas).toBe(7);
    const contagens = estado.registros.filter((registro) => registro.head);
    expect(contagens).toHaveLength(2);
    expect(contagens[1].not).toEqual(["actions_executed->>falhas=eq.[]"]);
  });
});

describe("interpretarAcoes", () => {
  it("le o formato atual { executadas, falhas }", () => {
    expect(
      interpretarAcoes({
        executadas: [{ type: "create_alert" }],
        falhas: [{ type: "send_email", error: "x" }],
      }),
    ).toEqual({
      executadas: ["create_alert"],
      falhas: [{ type: "send_email", error: "x" }],
    });
  });

  it("le o formato antigo (lista crua) sem inventar falha", () => {
    expect(interpretarAcoes([{ type: "send_notification" }])).toEqual({
      executadas: ["send_notification"],
      falhas: [],
    });
  });

  it("nao quebra com null nem com formato inesperado", () => {
    expect(interpretarAcoes(null)).toEqual({ executadas: [], falhas: [] });
    expect(interpretarAcoes("texto")).toEqual({ executadas: [], falhas: [] });
  });
});
