import { supabase } from "@/integrations/supabase/client";
import { invokeEdge } from "@/lib/edgeClient";

/**
 * Dispara os webhooks de frete cadastrados na aba "Webhooks" da transportadora.
 *
 * Antes deste módulo a tabela `freight_webhooks` só tinha escrita: o operador
 * cadastrava endpoint + segredo e nada era chamado. O despacho roda na edge
 * `freight-webhook-dispatch`, que assina o corpo com o `secret_key` do cadastro
 * (header `x-loggi-signature: sha256=<hmac>`).
 *
 * Falha aqui nunca pode quebrar o fluxo operacional: o evento já foi gravado no
 * banco quando isto é chamado.
 */
export const EVENTO_STATUS_ALTERADO = "entrega.status_alterado";
export const EVENTO_ENTREGA_CRIADA = "entrega.criada";
export const EVENTO_COTACAO_SOLICITADA = "cotacao.solicitada";

export async function dispararWebhooksFrete(
  eventType: string,
  payload: Record<string, unknown>,
  transportadoraId?: string | null,
): Promise<void> {
  try {
    await invokeEdge("freight-webhook-dispatch", {
      event_type: eventType,
      transportadora_id: transportadoraId ?? null,
      payload,
    });
  } catch {
    // Endpoint do cliente fora do ar não é erro do fluxo que gerou o evento.
  }
}
