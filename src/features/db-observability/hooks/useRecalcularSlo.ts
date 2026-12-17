import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { SloDaily } from "../types";

/**
 * Reprocessa o SLO de um dia (`compute_db_slo_for`). O job diário das 03:15 UTC só
 * calcula "ontem"; se ele falhar, o dia fica sem barra no gráfico e não havia como
 * corrigir pela tela. A função devolve NULL quando o dia não tem nenhuma amostra de
 * saúde — isso não é erro, e quem chama precisa avisar que nada foi gravado.
 */
export async function recalcularSlo(dia: string): Promise<SloDaily | null> {
  const { data, error } = await supabase.rpc(
    "compute_db_slo_for" as never,
    { p_day: dia } as never,
  );
  if (error) throw error as Error;
  const linha = data as unknown as SloDaily | null;
  return linha?.day ? linha : null;
}

export function useRecalcularSlo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: recalcularSlo,
    onSuccess: (linha, dia) => {
      if (!linha) {
        toast.warning(`Sem amostras de saúde em ${dia}: nada foi recalculado`);
        return;
      }
      toast.success(
        `SLO de ${dia} recalculado: ${Number(linha.overall_slo_pct).toFixed(1)}%`,
      );
      qc.invalidateQueries({ queryKey: ["db-observability", "slo-daily"] });
    },
    onError: (e: Error) => toast.error(`Erro ao recalcular: ${e.message}`),
  });
}
