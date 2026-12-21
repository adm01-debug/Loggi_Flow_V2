import { supabase } from '@/integrations/supabase/client';
import { descreverFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';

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
      const { data, error } = await supabase.functions.invoke('evolution-whatsapp', {
        body: { action: 'send_text', data: params },
      });
      if (error) throw error;
      if (data?.circuitOpen) throw new Error('Serviço WhatsApp temporariamente indisponível (Circuit Breaker)');
      if (!data?.success) throw new Error(data?.error || 'Erro ao enviar mensagem');
      return data;
    },
    onSuccess: () => {
      toast.success('Mensagem WhatsApp enviada com sucesso!');
    },
    onError: (error) => {
      toast.error('Erro ao enviar WhatsApp', { description: error.message });
    },
  });

  const sendCotacao = useMutation({
    mutationFn: async (params: SendCotacaoParams) => {
      const { data, error } = await supabase.functions.invoke('evolution-whatsapp', {
        body: { action: 'send_cotacao', data: params },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Erro ao enviar cotação');
      return data;
    },
    onSuccess: () => {
      toast.success('Cotação enviada via WhatsApp automaticamente!');
    },
    onError: (error) => {
      toast.error('Erro ao enviar cotação via WhatsApp', { description: error.message });
    },
  });

  // `send_text` e `send_cotacao` exigem uma `instance` da lista fechada da
  // empresa (evolution-whatsapp/parse.ts:62) e o front nao tinha como saber
  // quais sao: por isso a tela de cotacao registrava a cotacao de WhatsApp como
  // pendente em vez de enviar. `list_instances` devolve so os nomes.
  const instancias = useQuery({
    queryKey: ['evolution-instancias'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('evolution-whatsapp', {
        body: { action: 'list_instances' },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Erro ao listar conexões do WhatsApp');
      return (data.instances ?? []) as string[];
    },
    staleTime: QUERY_STALE_TIME.STATIC,
    retry: false,
  });

  const checkStatus = useMutation({
    mutationFn: async (instance: string) => {
      const { data, error } = await supabase.functions.invoke('evolution-whatsapp', {
        body: { action: 'check_status', data: { instance } },
      });
      if (error) throw error;
      return data;
    },
      onError: (e) => toast.error("Erro: " + descreverFalha(e, "verificar o status da conexão WhatsApp")),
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
