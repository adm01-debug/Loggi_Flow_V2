import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from "sonner";
import { assertGravou } from "@/lib/conflitoVersao";
import { textoDeFalha } from "@/lib/mensagensErro";
import { invokeEdge } from "@/lib/edgeClient";

export interface ClientWebhook {
  id: string;
  url: string;
  description: string | null;
  events: string[];
  secret: string;
  active: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface WebhookDelivery {
  id: string;
  webhook_id: string;
  event_type: string;
  payload: Record<string, unknown> | null;
  response_status: number | null;
  error_message: string | null;
  success: boolean;
  created_at: string;
}

export interface WebhookInboundFailure {
  id: string;
  receiver: string;
  provider: string | null;
  event_id: string | null;
  response_status: number;
  error_message: string;
  created_at: string;
}

export function useClientWebhooks() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const {
    data: webhooks = [],
    isLoading,
    isError: isErrorWebhooks,
    error: erroWebhooks,
    refetch: refetchWebhooks,
  } = useQuery({
    queryKey: ["client-webhooks"],
    queryFn: async () => {
      const { data } = await supabase
        .from("client_webhooks")
        .select("*")
        .order("created_at", { ascending: false });
      return data as ClientWebhook[];
    },
    enabled: !!user?.id,
  });

  const {
    data: deliveries = [],
    isLoading: isLoadingDeliveries,
    isError: isErrorDeliveries,
    error: erroDeliveries,
  } = useQuery({
    queryKey: ["webhook-deliveries"],
    queryFn: async () => {
      const { data } = await supabase
        .from("webhook_deliveries")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      return data as WebhookDelivery[];
    },
    enabled: !!user?.id,
  });

  const {
    data: inboundFailures = [],
    isLoading: isLoadingInboundFailures,
    isError: isErrorInboundFailures,
  } = useQuery({
    queryKey: ["webhook-inbound-failures"],
    queryFn: async () => {
      const { data } = await supabase
        .from("webhook_inbound_failures")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      return data as WebhookInboundFailure[];
    },
    enabled: !!user?.id,
  });

  const createWebhook = useMutation({
    mutationFn: async (data: {
      url: string;
      description: string;
      events: string[];
    }) => {
      // Sem `error: throw` a policy de INSERT negada devolvia sucesso e o
      // toast dizia "Webhook criado!" sem nada gravado.
      const { error } = await supabase.from("client_webhooks").insert({
        url: data.url,
        description: data.description,
        events: data.events,
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-webhooks"] });
      toast.success("Webhook criado!");
    },
    onError: (e: Error) => toast.error(textoDeFalha("cadastrar o webhook", e)),
  });

  const toggleWebhook = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error, count } = await supabase
        .from("client_webhooks")
        .update({ active }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Alterar o webhook");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-webhooks"] });
      toast.success("Webhook atualizado!");
    },
    onError: (e: Error) =>
      toast.error(textoDeFalha("ativar ou desativar o webhook", e)),
  });

  const deleteWebhook = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("client_webhooks")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Remover o webhook");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-webhooks"] });
      toast.success("Webhook removido!");
    },
    onError: (e: Error) => toast.error(textoDeFalha("excluir o webhook", e)),
  });

  const redeliverDelivery = useMutation({
    // Etapa 176: reenvio de uma tentativa anterior. O dispatcher assina de novo
    // (HMAC) e grava a nova tentativa em `webhook_deliveries`, preservando o historico.
    mutationFn: async (deliveryId: string) => {
      const data = await invokeEdge("webhook-status", {
        action: "redeliver",
        data: { delivery_id: deliveryId },
      });
      const resposta = data as { success?: boolean; status?: number } | null;
      if (!resposta?.success) {
        throw new Error(
          `Reenvio recusado pelo destino (HTTP ${resposta?.status ?? "?"})`,
        );
      }
      return resposta;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["webhook-deliveries"] });
      toast.success("Webhook reenviado!");
    },
    onError: (e: Error) => toast.error(textoDeFalha("reenviar a entrega", e)),
  });

  return {
    webhooks,
    deliveries,
    inboundFailures,
    isLoading,
    isLoadingDeliveries,
    isLoadingInboundFailures,
    isErrorInboundFailures,
    // Etapa 128: sem isto o painel mostrava a lista vazia quando a leitura
    // falhava — indistinguível de "não há webhook cadastrado".
    isErrorWebhooks,
    erroWebhooks,
    refetchWebhooks,
    isErrorDeliveries,
    erroDeliveries,
    createWebhook,
    toggleWebhook,
    deleteWebhook,
    redeliverDelivery,
  };
}
