/**
 * Payload de saida do `webhook-status` (etapa 047) e schema v1 do contrato
 * (etapa 106). O despachante e os parceiros validam contra este schema.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

export const PAYLOAD_VERSION = "v1" as const;

export const webhookStatusPayloadSchemaV1 = z.discriminatedUnion("event", [
  z.object({
    event: z.literal("entrega.status_changed"),
    version: z.literal(PAYLOAD_VERSION),
    occurred_at: z.string().datetime(),
    timestamp: z.string().datetime(),
    data: z.object({
      entrega_id: z.string().min(1),
      numero_entrega: z.string().optional(),
      old_status: z.string().optional(),
      new_status: z.string().min(1),
      codigo_rastreamento: z.string().optional(),
    }).strict(),
  }).strict(),
  z.object({
    event: z.literal("coleta.status_changed"),
    version: z.literal(PAYLOAD_VERSION),
    occurred_at: z.string().datetime(),
    timestamp: z.string().datetime(),
    data: z.object({
      coleta_id: z.string().min(1),
      numero_coleta: z.string().optional(),
      old_status: z.string().optional(),
      new_status: z.string().min(1),
    }).strict(),
  }).strict(),
]);

export type WebhookStatusPayloadV1 = z.infer<
  typeof webhookStatusPayloadSchemaV1
>;

export interface StatusChangePayloadInput {
  entity: "entrega" | "coleta";
  entregaId: string;
  coletaId?: string;
  oldStatus?: string;
  newStatus: string;
  numeroEntrega?: string;
  numeroColeta?: string;
  codigoRastreamento?: string;
  occurredAt?: string;
}

/** Monta o corpo enviado ao parceiro. `timestamp` repete `occurred_at`. */
export function montarPayloadStatusChange(
  input: StatusChangePayloadInput,
): WebhookStatusPayloadV1 {
  const occurredAt = input.occurredAt ?? new Date().toISOString();
  if (input.entity === "coleta") {
    return {
      event: "coleta.status_changed",
      version: PAYLOAD_VERSION,
      occurred_at: occurredAt,
      timestamp: occurredAt,
      data: {
        coleta_id: input.coletaId ?? input.entregaId,
        numero_coleta: input.numeroColeta,
        old_status: input.oldStatus,
        new_status: input.newStatus,
      },
    };
  }
  return {
    event: "entrega.status_changed",
    version: PAYLOAD_VERSION,
    occurred_at: occurredAt,
    timestamp: occurredAt,
    data: {
      entrega_id: input.entregaId,
      numero_entrega: input.numeroEntrega,
      old_status: input.oldStatus,
      new_status: input.newStatus,
      codigo_rastreamento: input.codigoRastreamento,
    },
  };
}

/**
 * Assinatura HMAC-SHA256 do corpo JSON, em hex — contrato do `X-Webhook-Signature`.
 *
 * Etapa 047: com `timestamp`, o segredo assina `"<ts>.<corpo>"` e o parceiro
 * consegue recusar reenvio fora de janela. Sem `timestamp`, assina so o corpo,
 * que e o que os parceiros ja integrados verificam.
 */
export async function assinarPayload(
  secret: string,
  payload: unknown,
  timestamp?: string,
): Promise<string> {
  const hmacKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const corpo = JSON.stringify(payload);
  const signature = await crypto.subtle.sign(
    "HMAC",
    hmacKey,
    new TextEncoder().encode(timestamp ? `${timestamp}.${corpo}` : corpo),
  );
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
