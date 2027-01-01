import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export type RankTier = "bronze" | "silver" | "gold" | "platinum" | "diamond";

export interface CarrierRanking {
  transportadoraId: string;
  nome: string;
  period: string;
  totalShipments: number;
  onTimeShipments: number;
  slaPercentage: number;
  efficiencyScore: number;
  rankTier: RankTier;
  lastUpdated: string | null;
}

/**
 * Ranking das transportadoras gravado por `update_carrier_ranking()`
 * (trigger em `entregas` quando o status vira `entregue`/`finalizado`).
 *
 * Antes desta leitura a tabela `carrier_rankings` era só escrita — nenhuma
 * tela consumia. O nome vem de `transportadoras` numa consulta só.
 * Detalhe: docs/pendencias/09-02-tabelas-sem-ref.md.
 */
export function useCarrierRankings(period = "all_time") {
  return useQuery({
    queryKey: ["carrier-rankings", period],
    queryFn: async (): Promise<CarrierRanking[]> => {
      const { data, error } = await supabase
        .from("carrier_rankings")
        .select(
          "transportadora_id, period, total_shipments, on_time_shipments, sla_percentage, efficiency_score, rank_tier, last_updated",
        )
        .eq("period", period)
        .order("sla_percentage", { ascending: false })
        .order("total_shipments", { ascending: false })
        .limit(100);

      if (error) throw error;
      if (!data || data.length === 0) return [];

      const ids = [...new Set(data.map((r) => r.transportadora_id))];
      const { data: transportadoras } = await supabase
        .from("transportadoras_publicas")
        .select("id, nome_fantasia")
        .in("id", ids);
      const nomePorId = new Map<string, string>();
      for (const t of transportadoras ?? []) {
        if (t.id && t.nome_fantasia) nomePorId.set(t.id, t.nome_fantasia);
      }

      return data.map((r) => ({
        transportadoraId: r.transportadora_id,
        nome: nomePorId.get(r.transportadora_id) ?? "Transportadora removida",
        period: r.period,
        totalShipments: r.total_shipments ?? 0,
        onTimeShipments: r.on_time_shipments ?? 0,
        slaPercentage: Number(r.sla_percentage ?? 0),
        efficiencyScore: Number(r.efficiency_score ?? 0),
        rankTier: (r.rank_tier ?? "bronze") as RankTier,
        lastUpdated: r.last_updated,
      }));
    },
    staleTime: QUERY_STALE_TIME.LOGS,
  });
}

const RANK_ORDEM: Record<RankTier, number> = {
  bronze: 1,
  silver: 2,
  gold: 3,
  platinum: 4,
  diamond: 5,
};

/** Maior tier entre as transportadoras: o selo que resume a operação. */
export function melhorTier(rankings: CarrierRanking[]): RankTier | null {
  let melhor: RankTier | null = null;
  for (const r of rankings) {
    if (!melhor || RANK_ORDEM[r.rankTier] > RANK_ORDEM[melhor]) {
      melhor = r.rankTier;
    }
  }
  return melhor;
}

export const RANK_TIER_ORDEM = RANK_ORDEM;
