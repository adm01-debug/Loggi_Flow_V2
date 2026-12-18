import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export interface ContagemCliente {
  total: number;
  pendentes: number;
}

/**
 * Etapa 129 do plano de contratos: as entregas de cada cliente passam a ser
 * contadas pelo banco (`get_clientes_contagem_entregas`) em vez de a tela
 * baixar ate 2000 linhas de `entregas` e somar no navegador. Contagem cortada
 * pelo limit virava numero errado no cartao e na lista.
 */
export function useClientesContagem() {
  return useQuery({
    queryKey: ["clientes", "contagem-entregas"],
    staleTime: QUERY_STALE_TIME.STATIC,
    queryFn: async (): Promise<Map<string, ContagemCliente>> => {
      const { data, error } = await supabase.rpc("get_clientes_contagem_entregas");
      if (error) throw error;
      const mapa = new Map<string, ContagemCliente>();
      for (const linha of (data ?? []) as Array<{
        cliente_id: string;
        total_entregas: number | string;
        entregas_pendentes: number | string;
      }>) {
        mapa.set(linha.cliente_id, {
          total: Number(linha.total_entregas ?? 0),
          pendentes: Number(linha.entregas_pendentes ?? 0),
        });
      }
      return mapa;
    },
  });
}

export default useClientesContagem;
