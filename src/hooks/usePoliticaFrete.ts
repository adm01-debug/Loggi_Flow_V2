/**
 * E364: politica de frete de corrida (teto automatico).
 *
 * O numero mora no banco (`corrida.politica_frete`) e a RPC confere se quem
 * chama e gestor ou admin antes de gravar, guardando quem mudou e quando.
 * A tela nunca decide o teto sozinha: so mostra e envia.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export interface PoliticaFrete {
  teto_automatico: number;
  permite_rateio_por_valor: boolean;
  rateio_por_valor_apenas_percentual: boolean;
  atualizado_por?: string | null;
  atualizado_por_email?: string | null;
  atualizado_em?: string | null;
  pode_alterar?: boolean;
}

export interface PoliticaFreteEntrada {
  teto_automatico: number;
  permite_rateio_por_valor: boolean;
  rateio_por_valor_apenas_percentual: boolean;
}

const CHAVE = ["corrida", "politica-frete"];

export function usePoliticaFrete(podeVer: boolean) {
  return useQuery({
    queryKey: CHAVE,
    enabled: podeVer,
    queryFn: async (): Promise<PoliticaFrete> => {
      const { data, error } = await supabase.rpc("corrida_politica_frete");
      if (error) throw error;
      return data as unknown as PoliticaFrete;
    },
  });
}

export function useSalvarPoliticaFrete() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: PoliticaFreteEntrada) => {
      const { data, error } = await supabase.rpc("corrida_politica_frete_definir", {
        p_teto_automatico: p.teto_automatico,
        p_permite_rateio_por_valor: p.permite_rateio_por_valor,
        p_rateio_por_valor_apenas_percentual: p.rateio_por_valor_apenas_percentual,
      });
      if (error) throw error;
      return data as unknown as PoliticaFrete;
    },
    onSuccess: (dados) => {
      cliente.setQueryData(CHAVE, dados);
      toast.success(
        `Teto automático agora é ${dados.teto_automatico.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}`,
      );
    },
    onError: (erro: Error) => {
      toast.error("Não gravou a política de frete", { description: erro.message });
    },
  });
}