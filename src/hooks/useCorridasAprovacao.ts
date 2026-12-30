/**
 * E284: corridas que passaram do teto e esperam decisao.
 *
 * O dinheiro e a regra moram no banco (`corrida_loggi_aprovar` /
 * `corrida_loggi_recusar`), que confere se quem chama e gestor ou admin e
 * grava quem, quando e por que. Aqui so lemos a fila e disparamos a RPC —
 * a tela nunca decide sozinha.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export interface CorridaAguardando {
  id: string;
  loggi_corrida_id: string;
  tipo: string;
  solicitada_em: string;
  valor_maximo: number;
  valor_declarado: number | null;
  paradas: unknown;
  loggi_entrega_id: string | null;
  loggi_coleta_id: string | null;
}

const CHAVE = ["corridas", "aguardando-aprovacao"];

export function useCorridasAguardandoAprovacao(podeDecidir: boolean) {
  return useQuery({
    queryKey: CHAVE,
    enabled: podeDecidir,
    queryFn: async (): Promise<CorridaAguardando[]> => {
      const { data, error } = await supabase
        .from("corridas_loggi")
        .select(
          "id, loggi_corrida_id, tipo, solicitada_em, valor_maximo, valor_declarado, paradas, loggi_entrega_id, loggi_coleta_id",
        )
        .eq("situacao", "aguardando_aprovacao")
        .order("solicitada_em", { ascending: true })
        // Fila de aprovação é operacional: mais de 100 esperando é incidente,
        // não tela. Ordenado antes de cortar (regra do teto de listagem).
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as CorridaAguardando[];
    },
  });
}

export function useAprovarCorrida() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: {
      loggi_corrida_id: string;
      valor_maximo: number;
      motivo: string;
    }) => {
      const { data, error } = await supabase.rpc("corrida_loggi_aprovar", {
        p_loggi_corrida_id: p.loggi_corrida_id,
        p_valor_maximo: p.valor_maximo,
        p_motivo: p.motivo,
      });
      if (error) throw error;
      return data as string | null;
    },
    onSuccess: () => {
      toast.success("Corrida aprovada e enviada ao Lalamove.");
      void cliente.invalidateQueries({ queryKey: ["corridas"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRecusarCorrida() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { loggi_corrida_id: string; motivo: string }) => {
      const { data, error } = await supabase.rpc("corrida_loggi_recusar", {
        p_loggi_corrida_id: p.loggi_corrida_id,
        p_motivo: p.motivo,
      });
      if (error) throw error;
      return data as string | null;
    },
    onSuccess: () => {
      toast.success("Corrida recusada. Ela nao vai para a rua.");
      void cliente.invalidateQueries({ queryKey: ["corridas"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
