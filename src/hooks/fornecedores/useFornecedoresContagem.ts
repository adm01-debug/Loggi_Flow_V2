import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export interface ContagemFornecedor {
  total: number;
  pendentes: number;
  ultima: string | null;
}

/**
 * Etapa 130 do plano de contratos: a tela de Fornecedores baixava ate 2000
 * coletas so para contar. A RPC `get_fornecedores_contagem_coletas` devolve
 * total, pendentes e a data da ultima coleta por fornecedor, sem trafegar as
 * linhas e sem numero cortado pelo limit.
 */
export function useFornecedoresContagem() {
  return useQuery({
    queryKey: ["fornecedores", "contagem-coletas"],
    staleTime: QUERY_STALE_TIME.STATIC,
    queryFn: async (): Promise<Map<string, ContagemFornecedor>> => {
      const { data, error } = await supabase.rpc(
        "get_fornecedores_contagem_coletas",
      );
      if (error) throw error;
      const mapa = new Map<string, ContagemFornecedor>();
      for (const linha of (data ?? []) as Array<{
        fornecedor_id: string;
        total_coletas: number | string;
        coletas_pendentes: number | string;
        ultima_coleta: string | null;
      }>) {
        mapa.set(linha.fornecedor_id, {
          total: Number(linha.total_coletas ?? 0),
          pendentes: Number(linha.coletas_pendentes ?? 0),
          ultima: linha.ultima_coleta ?? null,
        });
      }
      return mapa;
    },
  });
}

export default useFornecedoresContagem;
