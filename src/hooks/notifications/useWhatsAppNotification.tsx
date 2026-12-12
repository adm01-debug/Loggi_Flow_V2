import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useFeatureFlags } from "@/hooks/security/useFeatureFlags";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";

type WhatsAppAction =
  | "send_status_update"
  | "send_delivery_notification"
  | "send_delivery_receipt"
  | "send_pickup_instructions"
  | "send_reschedule_notice"
  | "send_collection_alert"
  | "send_custom";

interface SendOptions {
  action: WhatsAppAction;
  phone: string;
  entrega_id?: string;
  coleta_id?: string;
  template?: string;
  variables?: Record<string, string>;
}

interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export function useWhatsAppNotification() {
  const [isSending, setIsSending] = useState(false);
  // `whatsapp_notifications_enabled` ja era respeitada no caminho automatico
  // (`supabase/functions/notify-client-status/index.ts:65`), mas nao aqui: com a
  // flag desligada o envio manual continuava mandando mensagem ao cliente.
  const { flags, isLoading: carregandoFlags } = useFeatureFlags();
  const whatsappAtivo =
    !carregandoFlags &&
    !isFlagDisabled(
      flags as FeatureFlagRow[],
      "whatsapp_notifications_enabled",
    );

  const sendNotification = async (options: SendOptions): Promise<SendResult> => {
    if (
      isFlagDisabled(
        flags as FeatureFlagRow[],
        "whatsapp_notifications_enabled",
      )
    ) {
      toast.error("Notificações WhatsApp desativadas nas configurações");
      return { success: false, error: "whatsapp_desativado" };
    }
    setIsSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-notification", {
        body: options,
      });

      if (error) {
        toast.error("Erro ao enviar notificação WhatsApp");
        return { success: false, error: error.message };
      }

      if (data?.success) {
        toast.success("Notificação WhatsApp enviada!");
        return { success: true, messageId: data.messageId };
      }

      toast.error(data?.error || "Erro desconhecido");
      return { success: false, error: data?.error };
    } catch {
      toast.error("Erro ao enviar notificação WhatsApp");
      return { success: false, error: "Unexpected error" };
    } finally {
      setIsSending(false);
    }
  };

  const sendStatusUpdate = (phone: string, entregaId: string) =>
    sendNotification({ action: "send_status_update", phone, entrega_id: entregaId });

  // Etapa 068: comprovante enviado ao cliente sob pedido.
  const sendDeliveryReceipt = (phone: string, entregaId: string) =>
    sendNotification({ action: "send_delivery_receipt", phone, entrega_id: entregaId });

  // Etapa 096: endereco da filial quando o cliente precisa retirar a carga.
  const sendPickupInstructions = (phone: string, entregaId: string) =>
    sendNotification({ action: "send_pickup_instructions", phone, entrega_id: entregaId });

  const sendDeliveryConfirmation = (phone: string, entregaId: string) =>
    sendNotification({ action: "send_delivery_notification", phone, entrega_id: entregaId });

  // Etapa 166: a data nova do reagendamento precisa chegar ao cliente antes
  // dele sair para o endereco na data antiga.
  const sendRescheduleNotice = (
    phone: string,
    entregaId: string,
    variables?: { previsao_nova?: string; previsao_anterior?: string; motivo?: string },
  ) =>
    sendNotification({
      action: "send_reschedule_notice",
      phone,
      entrega_id: entregaId,
      variables,
    });

  const sendCollectionAlert = (phone: string, coletaId: string) =>
    sendNotification({ action: "send_collection_alert", phone, coleta_id: coletaId });

  const sendCustomMessage = (phone: string, template: string, variables?: Record<string, string>) =>
    sendNotification({ action: "send_custom", phone, template, variables });

  return {
    isSending,
    whatsappAtivo,
    sendNotification,
    sendStatusUpdate,
    sendDeliveryConfirmation,
    sendDeliveryReceipt,
    sendPickupInstructions,
    sendRescheduleNotice,
    sendCollectionAlert,
    sendCustomMessage,
  };
}
