import { describe, it, expect, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import { useCarrierRankings, melhorTier } from "./useCarrierRankings";

/**
 * Ficha docs/pendencias/09-02-tabelas-sem-ref.md: `carrier_rankings` era so
 * escrita por `update_carrier_ranking()` e nenhuma tela lia. Estes testes
 * fecham o contrato de leitura: filtro pelo periodo, ordenacao por SLA e o
 * nome real da transportadora resolvido numa consulta so.
 */

const estado = vi.hoisted(() => ({
  filtros: [] as string[],
  ordens: [] as string[],
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: (colunas: string) => Chain;
    eq: (coluna: string, valor: string) => Chain;
    order: (coluna: string, opcoes?: { ascending?: boolean }) => Chain;
    in: (coluna: string, valores: string[]) => Chain;
    limit: (n: number) => Chain;
    then: (
      aceitar: (valor: unknown) => unknown,
      recusar?: (erro: unknown) => unknown,
    ) => Promise<unknown>;
  }
  const criarChain = (tabela: string, filtroPeriodo?: string): Chain => {
    const chain: Chain = {
      select: () => chain,
      eq: (coluna, valor) => {
        if (tabela === "carrier_rankings") {
          estado.filtros.push(`${coluna}=${valor}`);
        }
        return criarChain(tabela, valor);
      },
      order: (coluna) => {
        if (tabela === "carrier_rankings") estado.ordens.push(coluna);
        return chain;
      },
      in: () => chain,
      limit: () => chain,
      then: (aceitar, recusar) => {
        let resultado: unknown = { data: [], error: null };
        if (tabela === "carrier_rankings") {
          resultado = {
            data: [
              {
                transportadora_id: "t-1",
                period: filtroPeriodo ?? "all_time",
                total_shipments: 40,
                on_time_shipments: 38,
                sla_percentage: "95.00",
                efficiency_score: 0,
                rank_tier: "platinum",
                last_updated: "2026-12-03T00:00:00Z",
              },
              {
                transportadora_id: "t-2",
                period: filtroPeriodo ?? "all_time",
                total_shipments: 10,
                on_time_shipments: 6,
                sla_percentage: "60.00",
                efficiency_score: 0,
                rank_tier: "bronze",
                last_updated: "2026-12-03T00:00:00Z",
              },
            ],
            error: null,
          };
        } else if (tabela === "transportadoras_publicas") {
          resultado = {
            data: [{ id: "t-1", nome_fantasia: "Rodonaves" }],
            error: null,
          };
        }
        return Promise.resolve(resultado).then(aceitar, recusar);
      },
    };
    return chain;
  };
  return { supabase: { from: (tabela: string) => criarChain(tabela) } };
});

describe("useCarrierRankings", () => {
  it("filtra pelo periodo e ordena por SLA antes do volume", async () => {
    const { result } = renderHookWithQuery(() => useCarrierRankings());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.filtros).toContain("period=all_time");
    expect(estado.ordens[0]).toBe("sla_percentage");
    expect(estado.ordens[1]).toBe("total_shipments");
  });

  it("devolve o nome real e converte o SLA numerico", async () => {
    const { result } = renderHookWithQuery(() => useCarrierRankings());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const [primeiro, segundo] = result.current.data ?? [];
    expect(primeiro.nome).toBe("Rodonaves");
    expect(primeiro.slaPercentage).toBe(95);
    expect(primeiro.rankTier).toBe("platinum");
    expect(segundo.nome).toBe("Transportadora removida");
  });

  it("melhorTier resume o tier mais alto e devolve null sem dados", () => {
    expect(melhorTier([])).toBeNull();
    expect(
      melhorTier([
        { rankTier: "bronze" } as never,
        { rankTier: "diamond" } as never,
        { rankTier: "gold" } as never,
      ]),
    ).toBe("diamond");
  });
});
