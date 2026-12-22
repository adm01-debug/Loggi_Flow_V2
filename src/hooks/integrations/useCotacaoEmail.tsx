import { useMutation } from "@tanstack/react-query";
import { invokeEdge, ehErroDeContrato } from "@/lib/edgeClient";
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

interface RespostaEnvioCotacao {
  success?: boolean;
  error?: string;
  [chave: string]: unknown;
}

export const useCotacaoEmail = () => {
  const sendCotacaoEmail = useMutation({
    mutationFn: async (params: SendCotacaoEmailParams) => {
      // Etapa 082: `invokeEdge` le o corpo da recusa. Antes, um 422 da edge
      // chegava como "non-2xx status code" e o operador nao sabia qual campo
      // corrigir nem qual `requestId` passar ao suporte.
      const data = await invokeEdge<RespostaEnvioCotacao>(
        "send-cotacao-email",
        params,
      );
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
        description:
          ehErroDeContrato(error) && error.fields.length > 0
            ? error.resumo
            : error.message,
      });
    },
  });

  return { sendCotacaoEmail };
};
