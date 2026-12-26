/**
 * Contrato v1 do `evolution-whatsapp` (etapa 048).
 *
 * `discriminatedUnion('action')` sobre as quatro acoes que o `switch` de
 * `index.ts:120` aceita. A regra de negocio continua em `parse.ts` (lista
 * fechada de instancias, E.164 com DDI, 4096 caracteres do WhatsApp); aqui o
 * envelope e validado, e acao fora da lista recebe 422 com
 * `fields: [{ path: 'action' }]` em vez do 400 generico de antes.
 *
 * `phone` fica 12-15 digitos com DDI opcional porque `parse.ts:13` e quem
 * decide — duplicar a regra em dois lugares faria uma mudar sem a outra.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * `.trim()` do Zod antes de `min`/`max` porque e o texto APARADO que o handler
 * media: `requireString` (`_shared/validate.ts:27`) apara e so entao compara com
 * `maxLength` (`validate.ts:34`), e `optionalLimitedString` (`parse.ts:53-54`)
 * compara o valor ja aparado por `optionalString` (`validate.ts:87`) com
 * `MAX_FIELD_LENGTH`. Medido no schema sem `.trim()`: `data.message` com 4090
 * caracteres mais 10 espacos nas pontas era aceito pelo handler e passava a
 * receber 422 `too_big`; o mesmo em `data.origem` com 198 caracteres mais 5
 * espacos. Aparar antes de medir restaura a paridade e tambem ja recusa "   "
 * em quem tem `min(1)`, que era o papel do antigo `.refine(soEspacos)`.
 */
const instancia = z.string().trim().min(1).max(64);
const telefone = z.string().trim().min(8).max(20);
/**
 * `.nullish()` e nao `.optional()`: `optionalString` (`_shared/validate.ts:80`)
 * trata `null` e `""` como ausencia, entao cliente que serializa campo vazio da
 * cotacao como `null` tinha o envio aceito — recusar agora seria apertar o
 * contrato. Por isso tambem nao ha `min(1)` aqui: `optionalString` devolve ""
 * para um campo so com espaco e o handler aceitava.
 */
const textoCotacao = z.string().trim().max(200).nullish();

const envioDeTexto = z
  .object({
    action: z.literal("send_text"),
    data: z
      .object({
        instance: instancia,
        phone: telefone,
        message: z.string().trim().min(1).max(4096),
      })
      .passthrough(),
  })
  .passthrough();

const envioDeCotacao = z
  .object({
    action: z.literal("send_cotacao"),
    data: z
      .object({
        instance: instancia,
        phone: telefone,
        transportadora: textoCotacao,
        origem: textoCotacao,
        destino: textoCotacao,
        peso: textoCotacao,
        volumes: textoCotacao,
        valor_mercadoria: textoCotacao,
      })
      .passthrough(),
  })
  .passthrough();

const listarInstancias = z
  .object({ action: z.literal("list_instances") })
  .passthrough();

const conferirStatus = z
  .object({
    action: z.literal("check_status"),
    // `.nullish()` pelo mesmo motivo de `textoCotacao`: quem manda `data: null`
    // ja era recusado por `parseStatusRequest` com o campo apontado, e nao e o
    // envelope que deve mudar esse caso de lugar.
    data: z.object({ instance: instancia }).passthrough().nullish(),
  })
  .passthrough();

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
export type Acao = (typeof ACOES)[number];

/** `true` quando o corpo nao traz uma `action` da lista (vira 422). */
export function acaoDesconhecida(corpo: unknown): boolean {
  const action = (corpo as { action?: unknown } | null)?.action;
  return !(ACOES as readonly unknown[]).includes(action);
}
