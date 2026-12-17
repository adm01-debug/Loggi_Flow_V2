import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  useItensDoRegistro,
  totalizarItens,
  type ItemDoRegistro,
} from "./useItensDoRegistro";

/**
 * Medido em 2026-12-17: `coleta_itens` e `entrega_itens` não tinham leitor
 * nenhum em `src/`. Estes testes fecham o contrato: a coluna de ligação muda
 * conforme a tabela, a consulta não dispara sem id, e o rodapé soma peças e peso
 * ignorando item sem peso.
 */

const estado = vi.hoisted(() => ({
  tabelas: [] as string[],
  filtros: [] as string[],
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: (colunas: string) => Chain;
    eq: (coluna: string, valor: string) => Chain;
    order: (coluna: string, opcoes?: { ascending?: boolean }) => Chain;
    limit: (n: number) => Chain;
    then: (aceitar: (valor: unknown) => unknown) => Promise<unknown>;
  }
  const LINHAS = [
    {
      id: "i-1",
      champions_item_id: "CH-0001",
      quantidade: "12",
      peso_kg: "3.5",
      criado_em: "2026-12-17T01:00:00Z",
    },
    {
      id: "i-2",
      champions_item_id: null,
      quantidade: 8,
      peso_kg: null,
      criado_em: null,
    },
  ];
  const criarChain = (tabela: string): Chain => {
    const chain: Chain = {
      select: () => chain,
      eq: (coluna, valor) => {
        estado.filtros.push(`${tabela}.${coluna}=${valor}`);
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      then: (aceitar) =>
        Promise.resolve(
          aceitar({ data: LINHAS, error: null }),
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
    },
  };
});

beforeEach(() => {
  estado.tabelas = [];
  estado.filtros = [];
});

describe("useItensDoRegistro", () => {
  it("liga coleta_itens por coleta_id", async () => {
    const { result } = renderHookWithQuery(() =>
      useItensDoRegistro("coleta_itens", "c-1"),
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(estado.tabelas).toEqual(["coleta_itens"]);
    expect(estado.filtros).toEqual(["coleta_itens.coleta_id=c-1"]);
    expect(result.current.data?.[0]).toEqual({
      id: "i-1",
      championsItemId: "CH-0001",
      quantidade: 12,
      pesoKg: 3.5,
      criadoEm: "2026-12-17T01:00:00Z",
    });
  });

  it("liga entrega_itens por entrega_id", async () => {
    const { result } = renderHookWithQuery(() =>
      useItensDoRegistro("entrega_itens", "e-9"),
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(estado.tabelas).toEqual(["entrega_itens"]);
    expect(estado.filtros).toEqual(["entrega_itens.entrega_id=e-9"]);
  });

  it("não consulta sem id do pai", async () => {
    const { result } = renderHookWithQuery(() =>
      useItensDoRegistro("coleta_itens", null),
    );
    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"));
    expect(estado.tabelas).toEqual([]);
  });
});

describe("totalizarItens", () => {
  const item = (over: Partial<ItemDoRegistro>): ItemDoRegistro => ({
    id: "x",
    championsItemId: "CH",
    quantidade: 1,
    pesoKg: null,
    criadoEm: "",
    ...over,
  });

  it("soma peças e peso, ignorando item sem peso", () => {
    expect(
      totalizarItens([
        item({ id: "a", quantidade: 10, pesoKg: 2.5 }),
        item({ id: "b", quantidade: 5, pesoKg: null }),
        item({ id: "c", quantidade: 1, pesoKg: 0.5 }),
      ]),
    ).toEqual({ linhas: 3, quantidade: 16, pesoKg: 3 });
  });

  it("devolve peso nulo quando nenhum item tem peso", () => {
    expect(totalizarItens([item({ quantidade: 4 })])).toEqual({
      linhas: 1,
      quantidade: 4,
      pesoKg: null,
    });
  });

  it("lista vazia soma zero", () => {
    expect(totalizarItens([])).toEqual({
      linhas: 0,
      quantidade: 0,
      pesoKg: null,
    });
  });
});
