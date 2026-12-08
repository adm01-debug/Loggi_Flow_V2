import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import { useTrackingAlerts, mapearAlerta } from "./useTrackingAlerts";

/**
 * `rastreamento_alertas` era escrita por três lugares (webhook do Lalamove duas vezes
 * e a tela de rastreamento) e lida por nenhum, com `resolved`/`resolved_at` e policy
 * de UPDATE prontos no banco. Estes testes fecham o contrato: filtro de abertos que
 * não perde linha com `resolved` NULL, paginação por faixa, ordenação estável e a
 * baixa gravando `resolved_at` (não há default nem trigger para ele).
 */

interface Registro {
  tabela: string;
  head: boolean;
  not: string[];
  eq: string[];
  order: string[];
  range: [number, number] | null;
  update: Record<string, unknown> | null;
  opcoesUpdate?: { count?: string };
}

const estado = vi.hoisted(() => ({
  registros: [] as Registro[],
  pagina: {
    data: [] as unknown[] | null,
    count: 0 as number | null,
    error: null as unknown,
  },
  contagem: { data: null as unknown, count: 7, error: null as unknown },
  updateError: null as unknown,
  updateCount: undefined as number | null | undefined,
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: (colunas: string, opcoes?: { head?: boolean }) => Chain;
    update: (
      valores: Record<string, unknown>,
      opcoes?: { count?: string },
    ) => Chain;
    not: (coluna: string, operador: string, valor: unknown) => Chain;
    eq: (coluna: string, valor: unknown) => Chain;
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
      eq: [],
      order: [],
      range: null,
      update: null,
    };
    estado.registros.push(registro);
    const chain: Chain = {
      select: (_colunas, opcoes) => {
        registro.head = opcoes?.head === true;
        return chain;
      },
      update: (valores, opcoes) => {
        registro.update = valores;
        registro.opcoesUpdate = opcoes;
        return chain;
      },
      not: (coluna, operador, valor) => {
        registro.not.push(`${coluna} ${operador} ${String(valor)}`);
        return chain;
      },
      eq: (coluna, valor) => {
        registro.eq.push(`${coluna}=${String(valor)}`);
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
      then: (aceitar, recusar) => {
        if (registro.update) {
          return Promise.resolve({
            error: estado.updateError,
            count: estado.updateCount,
          }).then(aceitar, recusar);
        }
        return Promise.resolve(
          registro.head ? estado.contagem : estado.pagina,
        ).then(aceitar, recusar);
      },
    };
    return chain;
  };
  return { supabase: { from: (tabela: string) => criarChain(tabela) } };
});

function linha(extra: Partial<Record<string, unknown>> = {}) {
  return {
    id: "alerta-1",
    lalamove_order_id: "LLM-77",
    coleta_id: "col-9",
    alert_type: "order_canceled",
    severity: "high",
    message: "Pedido cancelado: cliente ausente",
    latitude: -23.5,
    longitude: -46.6,
    resolved: false,
    resolved_at: null,
    created_at: "2026-12-01T10:00:00Z",
    ...extra,
  };
}

beforeEach(() => {
  estado.registros = [];
  estado.pagina = { data: [], count: 0, error: null };
  estado.contagem = { data: null, count: 7, error: null };
  estado.updateError = null;
  estado.updateCount = undefined;
});

function consultaDaPagina() {
  return estado.registros.find(
    (registro) => !registro.head && !registro.update,
  );
}

describe("mapearAlerta", () => {
  it("troca nº de pedido vazio por rótulo em vez de célula em branco", () => {
    expect(mapearAlerta(linha({ lalamove_order_id: "" })).pedidoLalamove).toBe(
      "sem nº de pedido",
    );
    expect(
      mapearAlerta(linha({ lalamove_order_id: null })).pedidoLalamove,
    ).toBe("sem nº de pedido");
  });

  it("converte coordenada numeric vinda como texto e aceita ausência", () => {
    const comTexto = mapearAlerta(
      linha({ latitude: "-23.55", longitude: "-46.63" }),
    );
    expect(comTexto.latitude).toBe(-23.55);
    expect(comTexto.longitude).toBe(-46.63);
    const sem = mapearAlerta(linha({ latitude: null, longitude: null }));
    expect(sem.latitude).toBeNull();
    expect(sem.longitude).toBeNull();
  });

  it("trata resolved NULL como não resolvido", () => {
    expect(mapearAlerta(linha({ resolved: null })).resolvido).toBe(false);
  });
});

describe("useTrackingAlerts", () => {
  it("abre em 'abertos' e não perde linha com resolved NULL", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useTrackingAlerts());

    await waitFor(() => expect(result.current.alertas).toHaveLength(1));
    const consulta = consultaDaPagina();
    expect(consulta?.tabela).toBe("rastreamento_alertas");
    // `.eq("resolved", false)` deixaria a linha NULL de fora; o filtro usa `not is true`.
    expect(consulta?.not).toEqual(["resolved is true"]);
    expect(consulta?.eq).toEqual([]);
  });

  it("no filtro 'todos' não aplica filtro de resolvido", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useTrackingAlerts("todos"));

    await waitFor(() => expect(result.current.alertas).toHaveLength(1));
    expect(consultaDaPagina()?.not).toEqual([]);
  });

  it("pagina por faixa com ordenação estável (created_at + id)", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() =>
      useTrackingAlerts("abertos", 10),
    );

    await waitFor(() => expect(result.current.alertas).toHaveLength(1));
    const consulta = consultaDaPagina();
    expect(consulta?.range).toEqual([0, 9]);
    expect(consulta?.order).toEqual(["created_at", "id"]);
  });

  it("conta abertos e abertos de severidade alta no servidor", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useTrackingAlerts());

    await waitFor(() => expect(result.current.contagens.abertos).toBe(7));
    expect(result.current.contagens.abertosAltos).toBe(7);
    const contagens = estado.registros.filter((registro) => registro.head);
    expect(contagens).toHaveLength(2);
    expect(contagens[1].eq).toEqual(["severity=high"]);
  });

  it("dá baixa gravando resolved e resolved_at", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useTrackingAlerts());

    await waitFor(() => expect(result.current.alertas).toHaveLength(1));
    await result.current.darBaixa("alerta-1");

    const baixa = estado.registros.find((registro) => registro.update);
    expect(baixa?.tabela).toBe("rastreamento_alertas");
    expect(baixa?.eq).toEqual(["id=alerta-1"]);
    expect(baixa?.update?.resolved).toBe(true);
    expect(typeof baixa?.update?.resolved_at).toBe("string");
  });

  it("zero linhas na baixa (RLS escondeu o alerta) vira erro em vez de sucesso", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    estado.updateCount = 0;
    const { result } = renderHookWithQuery(() => useTrackingAlerts());

    await waitFor(() => expect(result.current.alertas).toHaveLength(1));
    await expect(result.current.darBaixa("alerta-1")).rejects.toThrow(
      "nada foi alterado",
    );
    const baixa = estado.registros.find((registro) => registro.update);
    expect(baixa?.opcoesUpdate).toEqual({ count: "exact" });
  });

  it("propaga erro da baixa em vez de fingir sucesso", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    estado.updateError = new Error("recusado pela RLS");
    const { result } = renderHookWithQuery(() => useTrackingAlerts());

    await waitFor(() => expect(result.current.alertas).toHaveLength(1));
    await expect(result.current.darBaixa("alerta-1")).rejects.toThrow(
      "recusado pela RLS",
    );
  });

  it("sinaliza contagensFalhou em vez de mostrar zero quando a contagem quebra", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    estado.contagem = {
      data: null,
      count: 0,
      error: new Error("contagem recusada"),
    };
    const { result } = renderHookWithQuery(() => useTrackingAlerts());

    await waitFor(() => expect(result.current.contagensFalhou).toBe(true));
    expect(result.current.alertas).toHaveLength(1);
  });
});
