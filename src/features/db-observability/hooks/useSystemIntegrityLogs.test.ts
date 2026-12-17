import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  useSystemIntegrityLogs,
  mapearReparo,
  idDaEntidade,
} from "./useSystemIntegrityLogs";

/**
 * `nexus-auto-healing` corrige dados de produção, grava um reparo por linha em
 * `system_integrity_logs` e nenhuma tela lia a tabela. Estes testes fecham o contrato:
 * filtro de falha no servidor, paginação por faixa, ordenação estável (a edge grava a
 * rodada em um INSERT em lote, com `created_at` repetido) e `success` NULL de linha
 * antiga não virando "falhou".
 */

interface Registro {
  tabela: string;
  head: boolean;
  eq: string[];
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
  contagem: { data: null as unknown, count: 3, error: null as unknown },
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: (colunas: string, opcoes?: { head?: boolean }) => Chain;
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
      eq: [],
      order: [],
      range: null,
    };
    estado.registros.push(registro);
    const chain: Chain = {
      select: (_colunas, opcoes) => {
        registro.head = opcoes?.head === true;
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
    id: "reparo-1",
    action_type: "orphan_cleanup",
    description: "Auto-reparo Nexus: vinculo orfao removido",
    entity_affected: "entregas",
    severity: "low",
    success: true,
    error_message: null,
    metadata: { entity_id: "ent-42", detalhe_interno: "nao vai para a tela" },
    created_at: "2026-12-01T10:00:00Z",
    ...extra,
  };
}

beforeEach(() => {
  estado.registros = [];
  estado.pagina = { data: [], count: 0, error: null };
  estado.contagem = { data: null, count: 3, error: null };
});

function consultaDaPagina() {
  return estado.registros.find((registro) => !registro.head);
}

describe("idDaEntidade", () => {
  it("lê entity_id do metadata e ignora o resto", () => {
    expect(idDaEntidade({ entity_id: "abc", outro: 1 })).toBe("abc");
    expect(idDaEntidade({ entity_id: 42 })).toBe("42");
  });

  it("devolve null quando o metadata não traz entity_id utilizável", () => {
    expect(idDaEntidade(null)).toBeNull();
    expect(idDaEntidade({})).toBeNull();
    expect(idDaEntidade({ entity_id: "   " })).toBeNull();
    expect(idDaEntidade("texto")).toBeNull();
  });
});

describe("mapearReparo", () => {
  it("não transforma success NULL de linha antiga em falha", () => {
    expect(mapearReparo(linha({ success: null })).sucesso).toBe(true);
    expect(mapearReparo(linha({ success: false })).sucesso).toBe(false);
  });

  it("não deixa o metadata inteiro chegar à tela", () => {
    const reparo = mapearReparo(linha());
    expect(reparo.entidadeId).toBe("ent-42");
    expect(JSON.stringify(reparo)).not.toContain("detalhe_interno");
  });
});

describe("useSystemIntegrityLogs", () => {
  it("abre em 'todos' e não filtra no servidor", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useSystemIntegrityLogs());

    await waitFor(() => expect(result.current.reparos).toHaveLength(1));
    const consulta = consultaDaPagina();
    expect(consulta?.tabela).toBe("system_integrity_logs");
    expect(consulta?.eq).toEqual([]);
  });

  it("no filtro 'falhas' pede success=false ao servidor", async () => {
    estado.pagina = {
      data: [linha({ success: false, error_message: "update recusado" })],
      count: 1,
      error: null,
    };
    const { result } = renderHookWithQuery(() =>
      useSystemIntegrityLogs("falhas"),
    );

    await waitFor(() => expect(result.current.reparos).toHaveLength(1));
    expect(consultaDaPagina()?.eq).toEqual(["success=false"]);
    expect(result.current.reparos[0].erro).toBe("update recusado");
  });

  it("pagina por faixa com ordenação estável (created_at + id)", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() =>
      useSystemIntegrityLogs("todos", 10),
    );

    await waitFor(() => expect(result.current.reparos).toHaveLength(1));
    const consulta = consultaDaPagina();
    expect(consulta?.range).toEqual([0, 9]);
    expect(consulta?.order).toEqual(["created_at", "id"]);
  });

  it("conta total e falhas no servidor", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    const { result } = renderHookWithQuery(() => useSystemIntegrityLogs());

    await waitFor(() => expect(result.current.contagens.total).toBe(3));
    const contagens = estado.registros.filter((registro) => registro.head);
    expect(contagens).toHaveLength(2);
    expect(contagens[1].eq).toEqual(["success=false"]);
  });

  it("sinaliza contagensFalhou em vez de mostrar zero quando a contagem quebra", async () => {
    estado.pagina = { data: [linha()], count: 1, error: null };
    estado.contagem = {
      data: null,
      count: 0,
      error: new Error("contagem recusada"),
    };
    const { result } = renderHookWithQuery(() => useSystemIntegrityLogs());

    await waitFor(() => expect(result.current.contagensFalhou).toBe(true));
    expect(result.current.reparos).toHaveLength(1);
  });
});
