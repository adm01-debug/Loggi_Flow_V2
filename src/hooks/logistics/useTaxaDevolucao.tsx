import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Taxa de devolução: quantas das entregas da janela viraram logística reversa.
 *
 * O card de "Taxa de Devolução" mostrava `4.2%` chumbado no JSX. Não era número
 * velho: era inventado — medido em 2026-12-18, `entregas` não tem uma linha
 * sequer, então não existe taxa nenhuma para exibir. KPI inventado é pior que
 * KPI ausente, porque o operador decide em cima dele.
 *
 * O denominador é `entregas` (é a `logistica_reversa.entrega_id` que amarra as
 * duas tabelas), não o total de devoluções: devolução sobre devolução daria
 * sempre 100%.
 */

/** Janela da taxa, em dias. */
export const DIAS_DA_TAXA_DEVOLUCAO = 30;

export interface TaxaDevolucao {
  /** Percentual de entregas que viraram devolução; `null` quando não há base. */
  percentual: number | null;
  devolucoes: number;
  entregas: number;
}

export function useTaxaDevolucao() {
  return useQuery({
    queryKey: ["taxa-devolucao", DIAS_DA_TAXA_DEVOLUCAO],
    queryFn: async (): Promise<TaxaDevolucao> => {
      const desde = new Date(
        Date.now() - DIAS_DA_TAXA_DEVOLUCAO * 24 * 60 * 60 * 1000,
      ).toISOString();

      // `head: true` traz só a contagem: nenhuma linha trafega, então estas duas
      // consultas não precisam (nem aceitam) teto de listagem.
      const [entregas, devolucoes] = await Promise.all([
        supabase
          .from("entregas")
          .select("id", { count: "exact", head: true })
          .gte("created_at", desde)
          .is("deleted_at", null),
        supabase
          .from("logistica_reversa")
          .select("id", { count: "exact", head: true })
          .gte("created_at", desde),
      ]);

      if (entregas.error) throw entregas.error;
      if (devolucoes.error) throw devolucoes.error;

      const totalEntregas = entregas.count ?? 0;
      const totalDevolucoes = devolucoes.count ?? 0;

      return {
        entregas: totalEntregas,
        devolucoes: totalDevolucoes,
        // Sem entrega na janela não existe taxa. Devolver 0% seria mentir de
        // novo, só que para baixo: quem lê entenderia "nenhuma devolução".
        percentual:
          totalEntregas === 0 ? null : (totalDevolucoes / totalEntregas) * 100,
      };
    },
  });
}

/** Texto do card: o número, ou o motivo de não haver número. */
export function rotuloDaTaxaDevolucao(
  taxa: TaxaDevolucao | undefined,
  carregando: boolean,
  falhou: boolean,
): string {
  if (carregando) return "…";
  if (falhou || !taxa) return "—";
  if (taxa.percentual === null) return "—";
  return `${taxa.percentual.toFixed(1)}%`;
}

/** Base do cálculo, para o operador saber de onde veio o número. */
export function baseDaTaxaDevolucao(
  taxa: TaxaDevolucao | undefined,
  carregando: boolean,
  falhou: boolean,
): string {
  if (carregando) return "calculando…";
  if (falhou || !taxa) return "não foi possível calcular";
  if (taxa.entregas === 0) {
    return `sem entregas nos últimos ${DIAS_DA_TAXA_DEVOLUCAO} dias`;
  }
  return `${taxa.devolucoes} de ${taxa.entregas} entregas · ${DIAS_DA_TAXA_DEVOLUCAO} dias`;
}
