/**
 * Contrato v1 do `whatsapp-notification` (etapa 048).
 *
 * Espelha a interface `WhatsAppRequest` de `index.ts:45` — doze acoes, cada
 * uma com o que ela realmente consome. A acao e o discriminante; acao fora da
 * lista vira 422 com `fields: [{ path: 'action' }]`, em vez do 400 generico.
 *
 * Os campos de identificacao ficam opcionais de proposito: a action
 * `send_internal_alert` nao endereça por `phone` (vai pelos colaboradores e
 * grupos do DP), e `send_custom` aceita `destinatario`. Fechar esses campos em
 * obrigatorio aqui quebraria esses dois fluxos, que hoje funcionam.
 *
 * `variables` e `Record<string,string>` com limite de valor porque o texto vai
 * para dentro da mensagem e para o template do provedor.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const uuid = z.string().uuid();
const telefone = z.string().min(8).max(20);
const texto = z.string().min(1).max(4096);

const MARCOS = [
  "coletado",
  "chegou_cidade",
  "saiu_entrega",
  "entregue",
] as const;

const variaveis = z.record(z.string().max(2000)).optional();

const base = {
  phone: telefone.optional(),
  destinatario: z.enum(["interno", "cliente", "transportadora"]).optional(),
  template: z.string().min(1).max(80).optional(),
  variables: variaveis,
};

const porEntrega = z.object({
  action: z.literal("send_status_update"),
  entrega_id: uuid,
  ...base,
}).passthrough();

const marco = z.object({
  action: z.literal("send_status_marco"),
  entrega_id: uuid,
  marco: z.enum(MARCOS),
  ...base,
}).passthrough();

const notificacaoDeEntrega = z.object({
  action: z.literal("send_delivery_notification"),
  entrega_id: uuid.optional(),
  coleta_id: uuid.optional(),
  ...base,
}).passthrough();

const comprovante = z.object({
  action: z.literal("send_delivery_receipt"),
  entrega_id: uuid.optional(),
  ...base,
}).passthrough();

const instrucoesDeColeta = z.object({
  action: z.literal("send_pickup_instructions"),
  coleta_id: uuid.optional(),
  ...base,
}).passthrough();

const reagendamento = z.object({
  action: z.literal("send_reschedule_notice"),
  entrega_id: uuid.optional(),
  ...base,
}).passthrough();

const alertaDeColeta = z.object({
  action: z.literal("send_carrier_pickup_alert"),
  entrega_id: uuid.optional(),
  ...base,
}).passthrough();

const alertaDeRetirada = z.object({
  action: z.literal("send_collection_alert"),
  coleta_id: uuid.optional(),
  ...base,
}).passthrough();

/** Atraso, falha de normalizacao e aviso interno: so texto/variaveis. */
const somenteAviso = (acao:
  | "send_delay_alert"
  | "send_normalization_alert"
  | "send_internal_alert") =>
  z.object({ action: z.literal(acao), ...base }).passthrough();

const mensagemLivre = z.object({
  action: z.literal("send_custom"),
  ...base,
}).passthrough();

export const ACOES = [
  "send_status_update",
  "send_status_marco",
  "send_delivery_notification",
  "send_delivery_receipt",
  "send_pickup_instructions",
  "send_reschedule_notice",
  "send_carrier_pickup_alert",
  "send_collection_alert",
  "send_delay_alert",
  "send_normalization_alert",
  "send_custom",
  "send_internal_alert",
] as const;

export const v1 = z.discriminatedUnion("action", [
  porEntrega,
  marco,
  notificacaoDeEntrega,
  comprovante,
  instrucoesDeColeta,
  reagendamento,
  alertaDeColeta,
  alertaDeRetirada,
  somenteAviso("send_delay_alert"),
  somenteAviso("send_normalization_alert"),
  somenteAviso("send_internal_alert"),
  mensagemLivre,
]);

export type Input = z.infer<typeof v1>;
export type Acao = typeof ACOES[number];

/** `true` quando o corpo nao traz uma `action` da lista (vira 422). */
export function acaoDesconhecida(corpo: unknown): boolean {
  const action = (corpo as { action?: unknown } | null)?.action;
  return !(ACOES as readonly unknown[]).includes(action);
}