/**
 * Contrato v1 do `evolution-whatsapp` (etapa 048).
 *
 * `discriminatedUnion('action')` sobre as quatro acoes que o `switch` de
 * `index.ts:90` aceita. A regra de negocio continua em `parse.ts` (lista
 * fechada de instancias, E.164 com DDI, 4096 caracteres do WhatsApp); aqui o
 * envelope e validado, e acao fora da lista recebe 422 com
 * `fields: [{ path: 'action' }]` em vez do 400 generico de antes.
 *
 * `phone` fica 12-15 digitos com DDI opcional porque `parse.ts:13` e quem
 * decide — duplicar a regra em dois lugares faria uma mudar sem a outra.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const instancia = z.string().min(1).max(64);
const telefone = z.string().min(8).max(20);
const textoCotacao = z.string().max(200).optional();

const envioDeTexto = z.object({
  action: z.literal("send_text"),
  data: z.object({
    instance: instancia,
    phone: telefone,
    message: z.string().min(1).max(4096),
  }).passthrough(),
}).passthrough();

const envioDeCotacao = z.object({
  action: z.literal("send_cotacao"),
  data: z.object({
    instance: instancia,
    phone: telefone,
    transportadora: textoCotacao,
    origem: textoCotacao,
    destino: textoCotacao,
    peso: textoCotacao,
    volumes: textoCotacao,
    valor_mercadoria: textoCotacao,
  }).passthrough(),
}).passthrough();

const listarInstancias = z.object({ action: z.literal("list_instances") })
  .passthrough();

const conferirStatus = z.object({
  action: z.literal("check_status"),
  data: z.object({ instance: instancia }).passthrough().optional(),
}).passthrough();

export const ACOES = [
  "send_text",
  "send_cotacao",
  "list_instances",
  "check_status",
] as const;

export const v1 = z.discriminatedUnion("action", [
  envioDeTexto,
  envioDeCotacao,
  listarInstancias,
  conferirStatus,
]);

export type Input = z.infer<typeof v1>;
export type Acao = typeof ACOES[number];

/** `true` quando o corpo nao traz uma `action` da lista (vira 422). */
export function acaoDesconhecida(corpo: unknown): boolean {
  const action = (corpo as { action?: unknown } | null)?.action;
  return !(ACOES as readonly unknown[]).includes(action);
}