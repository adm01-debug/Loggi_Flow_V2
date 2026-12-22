import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { invokeEdge } from "@/lib/edgeClient";

interface SendCotacaoParams {
  instance: string;
  phone: string;
  transportadora?: string;
  origem?: string;
  destino?: string;
  peso?: string;
  volumes?: string;
  valor_mercadoria?: string;
}

interface SendTextParams {
  instance: string;
  phone: string;
  message: string;
}

export const useEvolutionWhatsApp = () => {
  const sendText = useMutation({
    mutationFn: async (params: SendTextParams) => {
      const data = await invokeEdge("evolution-whatsapp", {
        action: "send_text",
        data: params,
      });
      if (data?.circuitOpen)
        throw new Error(
          "Serviço WhatsApp temporariamente indisponível (Circuit Breaker)",
        );
      if (!data?.success)
        throw new Error(data?.error || "Erro ao enviar mensagem");
      return data;
    },
    onSuccess: () => {
      toast.success("Mensagem WhatsApp enviada com sucesso!");
    },
    onError: (error) => {
      toast.error("Erro ao enviar WhatsApp", { description: error.message });
    },
  });

  const sendCotacao = useMutation({
    mutationFn: async (params: SendCotacaoParams) => {
      const data = await invokeEdge("evolution-whatsapp", {
        action: "send_cotacao",
        data: params,
      });
      if (!data?.success)
        throw new Error(data?.error || "Erro ao enviar cotação");
      return data;
    },
    onSuccess: () => {
      toast.success("Cotação enviada via WhatsApp automaticamente!");
    },
    onError: (error) => {
      toast.error("Erro ao enviar cotação via WhatsApp", {
        description: error.message,
      });
    },
  });

  // `send_text` e `send_cotacao` exigem uma `instance` da lista fechada da
  // empresa (evolution-whatsapp/parse.ts:62) e o front nao tinha como saber
  // quais sao: por isso a tela de cotacao registrava a cotacao de WhatsApp como
  // pendente em vez de enviar. `list_instances` devolve so os nomes.
  const instancias = useQuery({
    queryKey: ["evolution-instancias"],
    queryFn: async () => {
      const data = await invokeEdge("evolution-whatsapp", {
        action: "list_instances",
      });
      if (!data?.success)
        throw new Error(data?.error || "Erro ao listar conexões do WhatsApp");
      return (data.instances ?? []) as string[];
    },
    staleTime: QUERY_STALE_TIME.STATIC,
    retry: false,
  });

  const checkStatus = useMutation({
    mutationFn: async (instance: string) => {
      const data = await invokeEdge("evolution-whatsapp", {
        action: "check_status",
        data: { instance },
      });
      return data;
    },
    onError: (e) =>
      toast.error(
        "Erro: " + descreverFalha(e, "verificar o status da conexão WhatsApp"),
      ),
  });

  return {
    sendText,
    sendCotacao,
    checkStatus,
    /** Conexões WhatsApp liberadas para a empresa; vazio = Evolution não configurada. */
    instancias,
    isSending: sendText.isPending || sendCotacao.isPending,
  };
};
