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
 * `variables` e `Record<string,string>` sem teto de tamanho por valor: o teto de
 * 2000 da etapa 048 nunca valeu (o schema nao era importado) e, medido ao
 * ligar, recusava os dois chamadores vivos — ver a nota em `variaveis`.
 *
 * Campo acessorio e `.nullish()`, nao `.optional()` (ajuste ao ligar o schema
 * ao handler): o handler le todos eles como `body.phone ? ... : ""`,
 * `body.variables?.motivo ?? null` e `body.entrega_id || ""`, ou seja, trata
 * `null` igual a ausente — chamador que serializa ausencia como `null` tinha a
 * requisicao aceita e passaria a tomar 422 so pela ligacao do contrato.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const uuid = z.string().uuid();
/**
 * `phone` sem piso nem teto: o handler nao mede tamanho nenhum — faz
 * `body.phone ? normalizeDestino(body.phone) : ""` (`index.ts:182`), e
 * `normalizeDestino` devolve a string intacta quando ela tem `@`
 * (`index.ts:993-997`), que e o caso do JID de grupo e do e-mail de
 * colaborador do DP. Medido com `min(8).max(20)`: e-mail de 41 chars e JID de
 * 23 chars saiam com `phone:too_big` e `phone: ""` com `phone:too_small`, os
 * tres aceitos antes da ligacao (`""` e falsy, o handler trata como ausente).
 */
const telefone = z.string();

const MARCOS = [
  "coletado",
  "chegou_cidade",
  "saiu_entrega",
  "entregue",
] as const;

/**
 * Sem `.max()` por valor: o handler nao tinha teto nenhum e o canal aceita ate
 * `TEXTO_MAX = 4096` ja aparado (`_shared/zappMensagens.ts:14,144`). Medido com
 * o teto de 2000: `log-security-event/index.ts:351-356` (envelope de 108 chars
 * em volta de `description`, que ele proprio aceita ate 2000) e o resumo de
 * `scheduled-reports/index.ts:586` saiam com `variables.message:too_big` — os
 * dois so registram log na recusa, entao virariam perda silenciosa.
 */
const variaveis = z.record(z.string()).nullish();

const base = {
  phone: telefone.nullish(),
  destinatario: z.enum(["interno", "cliente", "transportadora"]).nullish(),
  template: z.string().min(1).max(80).nullish(),
  variables: variaveis,
};

const porEntrega = z
  .object({
    action: z.literal("send_status_update"),
    entrega_id: uuid,
    ...base,
  })
  .passthrough();

const marco = z
  .object({
    action: z.literal("send_status_marco"),
    entrega_id: uuid,
    marco: z.enum(MARCOS),
    ...base,
  })
  .passthrough();

const notificacaoDeEntrega = z
  .object({
    action: z.literal("send_delivery_notification"),
    entrega_id: uuid.nullish(),
    coleta_id: uuid.nullish(),
    ...base,
  })
  .passthrough();

const comprovante = z
  .object({
    action: z.literal("send_delivery_receipt"),
    entrega_id: uuid.nullish(),
    ...base,
  })
  .passthrough();

const instrucoesDeColeta = z
  .object({
    action: z.literal("send_pickup_instructions"),
    coleta_id: uuid.nullish(),
    ...base,
  })
  .passthrough();

const reagendamento = z
  .object({
    action: z.literal("send_reschedule_notice"),
    entrega_id: uuid.nullish(),
    ...base,
  })
  .passthrough();

const alertaDeColeta = z
  .object({
    action: z.literal("send_carrier_pickup_alert"),
    entrega_id: uuid.nullish(),
    ...base,
  })
  .passthrough();

const alertaDeRetirada = z
  .object({
    action: z.literal("send_collection_alert"),
    coleta_id: uuid.nullish(),
    ...base,
  })
  .passthrough();

/** Atraso, falha de normalizacao e aviso interno: so texto/variaveis. */
const somenteAviso = (
  acao: "send_delay_alert" | "send_normalization_alert" | "send_internal_alert",
) => z.object({ action: z.literal(acao), ...base }).passthrough();

const mensagemLivre = z
  .object({
    action: z.literal("send_custom"),
    ...base,
  })
  .passthrough();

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
export type Acao = (typeof ACOES)[number];

/** `true` quando o corpo nao traz uma `action` da lista (vira 422). */
export function acaoDesconhecida(corpo: unknown): boolean {
  const action = (corpo as { action?: unknown } | null)?.action;
  return !(ACOES as readonly unknown[]).includes(action);
}
