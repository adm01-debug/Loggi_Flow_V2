import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SendCotacaoEmailParams {
  to: string;
  transportadora: string;
  origem: string;
  destino: string;
  peso_kg?: string;
  volumes?: string;
  valor_mercadoria?: string;
  observacoes?: string;
}

export const useCotacaoEmail = () => {
  const sendCotacaoEmail = useMutation({
    mutationFn: async (params: SendCotacaoEmailParams) => {
      const { data, error } = await supabase.functions.invoke(
        "send-cotacao-email",
        { body: params },
      );
      if (error) throw error;
      if (!data?.success) {
        throw new Error(data?.error || "Erro ao enviar e-mail de cotação");
      }
      return data;
    },
    onSuccess: () => {
      toast.success("Cotação enviada por e-mail automaticamente!");
    },
    onError: (error: Error) => {
      toast.error("Erro ao enviar cotação por e-mail", {
        description: error.message,
      });
    },
  });

  return { sendCotacaoEmail };
};
