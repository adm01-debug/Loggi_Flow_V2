import {
  optionalString,
  requireEnum,
  requireString,
  ValidationError,
} from "../_shared/validate.ts";

export const ALLOWED_ACTIONS = [
  "notify_status_change",
  "list_webhooks",
  // Etapa 176: reenvio de uma entrega anterior (historico em webhook_deliveries).
  "redeliver",
] as const;
export const ALLOWED_ENTITIES = ["entrega", "coleta"] as const;

export interface StatusChangeData {
  entity: "entrega" | "coleta";
  entrega_id: string;
  coleta_id?: string;
  new_status: string;
  old_status?: string;
  numero_entrega?: string;
  numero_coleta?: string;
  codigo_rastreamento?: string;
}

export type ParsedWebhookStatusRequest =
  | { action: "notify_status_change"; data: StatusChangeData }
  | { action: "redeliver"; data: { delivery_id: string } }
  | { action: "list_webhooks" };

/**
 * B-04: `data` era desestruturado antes de existir — corpo sem `data` devolvia 500,
 * e `new_status` ausente fazia `events.includes(undefined)` não casar webhook
 * nenhum: a notificação morria em silêncio, o que é pior que o erro visível.
 */
export function parseWebhookStatusInput(
  body: Record<string, unknown>,
): ParsedWebhookStatusRequest {
  const action = requireEnum(body, "action", ALLOWED_ACTIONS);
  if (action === "list_webhooks") return { action };

  /** Reenvio: so o id da entrega ja registrada em `webhook_deliveries`. */
  if (action === "redeliver") {
    const data = requireRecord(body, "data");
    return {
      action,
      data: { delivery_id: requireString(data, "delivery_id") },
    };
  }

  const data = requireRecord(body, "data");
  // `entity` ausente = entrega: os chamadores antigos (e o front) não mandam o campo.
  const entity = optionalString(data, "entity") ?? "entrega";
  if (!(ALLOWED_ENTITIES as readonly string[]).includes(entity)) {
    throw new ValidationError("entity", "entity must be entrega or coleta");
  }
  return {
    action,
    data: {
      entity: entity as "entrega" | "coleta",
      // O id chega em `entrega_id` ou `coleta_id`; o contrato antigo só conhecia o primeiro.
      entrega_id: requireString(data, "entrega_id"),
      coleta_id: optionalString(data, "coleta_id"),
      new_status: requireString(data, "new_status"),
      old_status: optionalString(data, "old_status"),
      numero_entrega: optionalString(data, "numero_entrega"),
      numero_coleta: optionalString(data, "numero_coleta"),
      codigo_rastreamento: optionalString(data, "codigo_rastreamento"),
    },
  };
}

export function requireRecord(
  obj: Record<string, unknown>,
  field: string,
): Record<string, unknown> {
  const val = obj[field];
  if (val === null || typeof val !== "object" || Array.isArray(val)) {
    throw new ValidationError(
      field,
      `${field} is required and must be an object`,
    );
  }
  return val as Record<string, unknown>;
}
