import { CalendarClock, FileText, MapPin, MessageCircle } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useWhatsAppNotification } from "@/hooks/notifications/useWhatsAppNotification";

interface AvisarClienteWhatsAppProps {
  entregaId: string;
  // `entregas.contato_cliente`, preenchido do telefone do cliente ao escolher
  // o cliente no formulario de envio.
  telefone: string | null;
  status: string;
}

// Entrega ja concluida manda a confirmacao de entrega; o resto manda o status
// atual. Sao os dois templates que a edge function `whatsapp-notification`
// monta a partir da propria entrega.
const CONCLUIDOS = ["entregue", "finalizado"];

export function AvisarClienteWhatsApp({
  entregaId,
  telefone,
  status,
}: AvisarClienteWhatsAppProps) {
  const {
    isSending,
    whatsappAtivo,
    sendStatusUpdate,
    sendDeliveryConfirmation,
    sendDeliveryReceipt,
    sendPickupInstructions,
    sendRescheduleNotice,
  } = useWhatsAppNotification();
  const numero = telefone?.trim() || "";
  let rotulo = "Avisar Cliente (WhatsApp)";
  if (!whatsappAtivo) rotulo = "WhatsApp desativado";
  else if (!numero) rotulo = "Sem telefone do cliente";

  return (
    <>
      <DropdownMenuItem
        className="rounded-xl h-11 font-bold gap-2"
        disabled={!numero || isSending || !whatsappAtivo}
        title={
          whatsappAtivo
            ? undefined
            : "Ative a flag whatsapp_notifications_enabled em Configurações para avisar o cliente"
        }
        onClick={() => {
          if (!numero || !whatsappAtivo) return;
          if (CONCLUIDOS.includes(status)) {
            void sendDeliveryConfirmation(numero, entregaId);
            return;
          }
          void sendStatusUpdate(numero, entregaId);
        }}
      >
        <MessageCircle className="w-4 h-4 text-success" /> {rotulo}
      </DropdownMenuItem>
      {status === "ocorrencia" && (
        <DropdownMenuItem
          className="rounded-xl h-11 font-bold gap-2"
          disabled={!numero || isSending || !whatsappAtivo}
          title={
            whatsappAtivo
              ? "Envia o endereco da filial para o cliente retirar a carga"
              : "Ative a flag whatsapp_notifications_enabled em Configuracoes"
          }
          onClick={() => {
            if (!numero || !whatsappAtivo) return;
            void sendPickupInstructions(numero, entregaId);
          }}
        >
          <MapPin className="w-4 h-4 text-success" /> Enviar endereco de retirada
        </DropdownMenuItem>
      )}
      {status === "ocorrencia" && (
        <DropdownMenuItem
          className="rounded-xl h-11 font-bold gap-2"
          disabled={!numero || isSending || !whatsappAtivo}
          title={
            whatsappAtivo
              ? "Envia a data nova do reagendamento (teto de 3 avisos por envio)"
              : "Ative a flag whatsapp_notifications_enabled em Configuracoes"
          }
          onClick={() => {
            if (!numero || !whatsappAtivo) return;
            void sendRescheduleNotice(numero, entregaId);
          }}
        >
          <CalendarClock className="w-4 h-4 text-success" /> Avisar reagendamento
        </DropdownMenuItem>
      )}
      {CONCLUIDOS.includes(status) && (
        <DropdownMenuItem
          className="rounded-xl h-11 font-bold gap-2"
          disabled={!numero || isSending || !whatsappAtivo}
          title={
            whatsappAtivo
              ? "Envia o link do comprovante de entrega sob pedido do cliente"
              : "Ative a flag whatsapp_notifications_enabled em Configurações"
          }
          onClick={() => {
            if (!numero || !whatsappAtivo) return;
            void sendDeliveryReceipt(numero, entregaId);
          }}
        >
          <FileText className="w-4 h-4 text-success" /> Enviar comprovante
          (WhatsApp)
        </DropdownMenuItem>
      )}
    </>
  );
}
