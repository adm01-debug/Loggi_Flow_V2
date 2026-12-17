import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import { useColetaEventos, rotuloDoEvento } from "./useColetaEventos";

/**
 * Medido em 2026-12-17: `coletas_eventos` (trilha de reagendamento,
 * cancelamento e ocorrência) não tinha leitor nenhum. Estes testes fecham o
 * contrato: filtro pela coleta, ordem do mais recente para o mais antigo e a
 * janela nova que só esta tabela guarda.
 */

const estado = vi.hoisted(() => ({
  filtros: [] as string[],
  ordens: [] as { coluna: string; ascending?: boolean }[],
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: (colunas: string) => Chain;
    eq: (coluna: string, valor: string) => Chain;
    order: (coluna: string, opcoes?: { ascending?: boolean }) => Chain;
    limit: (n: number) => Chain;
    then: (aceitar: (valor: unknown) => unknown) => Promise<unknown>;
  }
  const criarChain = (): Chain => {
    const chain: Chain = {
      select: () => chain,
      eq: (coluna, valor) => {
        estado.filtros.push(`${coluna}=${valor}`);
        return chain;
      },
      order: (coluna, opcoes) => {
        estado.ordens.push({ coluna, ascending: opcoes?.ascending });
        return chain;
      },
      limit: () => chain,
      then: (aceitar) =>
        Promise.resolve(
          aceitar({
            data: [
              {
                id: "ev-1",
                tipo: "reagendamento",
                status_anterior: "solicitada",
                status_novo: "solicitada",
                motivo: "Cliente pediu outro dia",
                janela_inicio: "2026-12-18T12:00:00Z",
                janela_fim: "2026-12-18T18:00:00Z",
                ocorrido_em: "2026-12-17T01:00:00Z",
                registrado_por: "u-1",
              },
            ],
            error: null,
          }),
        ) as Promise<unknown>,
    };
    return chain;
  };
  return { supabase: { from: () => criarChain() } };
});

beforeEach(() => {
  estado.filtros = [];
  estado.ordens = [];
});

describe("useColetaEventos", () => {
  it("filtra pela coleta e traz a janela nova", async () => {
    const { result } = renderHookWithQuery(() => useColetaEventos("c-1"));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(estado.filtros).toEqual(["coleta_id=c-1"]);
    expect(estado.ordens).toEqual([
      { coluna: "ocorrido_em", ascending: false },
    ]);
    expect(result.current.data?.[0]).toEqual({
      id: "ev-1",
      tipo: "reagendamento",
      statusAnterior: "solicitada",
      statusNovo: "solicitada",
      motivo: "Cliente pediu outro dia",
      janelaInicio: "2026-12-18T12:00:00Z",
      janelaFim: "2026-12-18T18:00:00Z",
      ocorridoEm: "2026-12-17T01:00:00Z",
      registradoPor: "u-1",
    });
  });

  it("não consulta sem coleta", async () => {
    const { result } = renderHookWithQuery(() => useColetaEventos(undefined));
    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"));
    expect(estado.filtros).toEqual([]);
  });
});

describe("rotuloDoEvento", () => {
  it("traduz os tipos conhecidos e devolve o cru para o resto", () => {
    expect(rotuloDoEvento("reagendamento")).toBe("Reagendada");
    expect(rotuloDoEvento("cancelamento")).toBe("Cancelada");
    expect(rotuloDoEvento("ocorrencia")).toBe("Ocorrência");
    expect(rotuloDoEvento("tipo_novo")).toBe("tipo_novo");
  });
});
