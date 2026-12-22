import { useState } from "react";
import { toast } from "sonner";
import { useFeatureFlags } from "@/hooks/security/useFeatureFlags";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";
import { invokeEdge } from "@/lib/edgeClient";

type WhatsAppAction =
  | "send_status_update"
  | "send_delivery_notification"
  | "send_delivery_receipt"
  | "send_pickup_instructions"
  | "send_reschedule_notice"
  | "send_carrier_pickup_alert"
  | "send_collection_alert"
  | "send_custom";

interface SendOptions {
  action: WhatsAppAction;
  /** Ausente em `send_carrier_pickup_alert` (numero vem da flag). */
  phone?: string;
  entrega_id?: string;
  coleta_id?: string;
  template?: string;
  variables?: Record<string, string>;
}

interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  /** Motivo de nada ter sido enviado mesmo com `success`. */
  skipped?: string;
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

  const sendNotification = async (
    options: SendOptions,
  ): Promise<SendResult> => {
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
      const data = await invokeEdge("whatsapp-notification", options);

      if (data?.success) {
        // Etapa 085: envio que a propria edge dispensou (ja avisado hoje, sem
        // coleta pendente) nao pode virar "enviada" no toast.
        if (data.skipped === "ja_avisado_hoje") {
          toast.info("A transportadora já foi avisada hoje.");
          return { success: true, skipped: data.skipped };
        }
        if (data.skipped === "sem_coletas_pendentes") {
          toast.info("Nenhuma coleta pendente neste momento.");
          return { success: true, skipped: data.skipped };
        }
        if (data.skipped === "limite_de_avisos") {
          toast.info(
            "Limite de avisos de reagendamento atingido para este envio.",
          );
          return { success: true, skipped: data.skipped };
        }
        toast.success("Notificação WhatsApp enviada!");
        return { success: true, messageId: data.messageId };
      }

      toast.error(data?.error || "Erro desconhecido");
      return { success: false, error: data?.error };
    } catch (err) {
      // Antes o motivo do `{ data, error }` do supabase era repassado ao
      // chamador; com o invokeEdge o erro chega aqui como excecao.
      const motivo =
        err instanceof Error && err.message
          ? err.message
          : "Erro ao enviar notificação WhatsApp";
      toast.error(motivo);
      return { success: false, error: motivo };
    } finally {
      setIsSending(false);
    }
  };

  const sendStatusUpdate = (phone: string, entregaId: string) =>
    sendNotification({
      action: "send_status_update",
      phone,
      entrega_id: entregaId,
    });

  // Etapa 068: comprovante enviado ao cliente sob pedido.
  const sendDeliveryReceipt = (phone: string, entregaId: string) =>
    sendNotification({
      action: "send_delivery_receipt",
      phone,
      entrega_id: entregaId,
    });

  // Etapa 096: endereco da filial quando o cliente precisa retirar a carga.
  const sendPickupInstructions = (phone: string, entregaId: string) =>
    sendNotification({
      action: "send_pickup_instructions",
      phone,
      entrega_id: entregaId,
    });

  const sendDeliveryConfirmation = (phone: string, entregaId: string) =>
    sendNotification({
      action: "send_delivery_notification",
      phone,
      entrega_id: entregaId,
    });

  // Etapa 166: a data nova do reagendamento precisa chegar ao cliente antes
  // dele sair para o endereco na data antiga.
  const sendRescheduleNotice = (
    phone: string,
    entregaId: string,
    variables?: {
      previsao_nova?: string;
      previsao_anterior?: string;
      motivo?: string;
    },
  ) =>
    sendNotification({
      action: "send_reschedule_notice",
      phone,
      entrega_id: entregaId,
      variables,
    });

  // Etapa 085 item 2: aviso de coleta do dia nao recebida para o WhatsApp
  // operacional da transportadora. Sem telefone: a edge resolve o numero na
  // feature flag `whatsapp_expedicao_operacional`.
  const sendCarrierPickupAlert = (phone?: string) =>
    sendNotification({ action: "send_carrier_pickup_alert", phone });

  const sendCollectionAlert = (phone: string, coletaId: string) =>
    sendNotification({
      action: "send_collection_alert",
      phone,
      coleta_id: coletaId,
    });

  const sendCustomMessage = (
    phone: string,
    template: string,
    variables?: Record<string, string>,
  ) => sendNotification({ action: "send_custom", phone, template, variables });

  return {
    isSending,
    whatsappAtivo,
    sendNotification,
    sendStatusUpdate,
    sendDeliveryConfirmation,
    sendDeliveryReceipt,
    sendPickupInstructions,
    sendRescheduleNotice,
    sendCarrierPickupAlert,
    sendCollectionAlert,
    sendCustomMessage,
  };
}
