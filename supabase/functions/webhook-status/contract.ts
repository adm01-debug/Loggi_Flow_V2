/**
 * Contrato v1 do `webhook-status`.
 *
 * Congela o corpo que o handler ja consome hoje, e nada alem: quem fazia a
 * recusa ate aqui era `parse.ts` (`requireEnum`/`requireString`/`optionalString`
 * + `requireRecord`), que responde `validationErrorResponse` — 422 tambem
 * (`_shared/validate.ts:118`), mas no envelope antigo `{error, field, message}`,
 * um campo so. O schema reproduz exatamente aquelas regras e passa a responder no
 * envelope unico de `_shared/contracts` (422 `VALIDATION_FAILED` com
 * `fields[].path`, `data.` incluso).
 *
 * `action` e uniao discriminada porque cada valor leva a um `switch` com
 * exigencias diferentes (`index.ts:58-335`): `list_webhooks` nao le `data`,
 * `redeliver` so le `data.delivery_id` e `notify_status_change` le os campos da
 * mudanca de status. Medido com zod 3.22.4: corpo sem `action`, com `action`
 * vazio, nulo ou de outro tipo sai com `path: ["action"]`
 * (`invalid_union_discriminator`), o mesmo campo que `requireEnum` citava.
 *
 * Cada objeto e `.passthrough()`: `parse.ts` le chave por chave e ignora o
 * resto, entao chave extra nunca derrubou a requisicao e nao pode passar a
 * derrubar.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Paridade com o `requireString` de `_shared/validate.ts:21`: ele recusa com
 * `val.trim().length === 0` e devolve `val.trim()` (linha 43). O `.trim()` do
 * Zod transforma ANTES de medir, entao `min(1)` ja recusa "   " sozinho — sem
 * `.refine`, que daria um segundo erro para o mesmo campo.
 *
 * SEM `.max(...)`: `parse.ts:63,65,48` chama `requireString` sem `opts`, e
 * `_shared/validate.ts:34` so compara comprimento quando `opts.maxLength` vem.
 * Medido: `entrega_id`/`delivery_id` com 129 chars e `new_status` com 65 sao
 * ACEITOS hoje. Teto que o handler nao tinha nao se inventa aqui; esta funcao
 * tambem nao tem teto de corpo (`index.ts:68` usa `req.json()` cru), entao nao
 * ha de onde herdar um limite de sanidade.
 */
const textoObrigatorio = z.string().trim().min(1);

/**
 * Acessorio e `.nullish()`, nao `.optional()`: `optionalString`
 * (`_shared/validate.ts:84`) devolve `undefined` para `undefined`, `null` E `""`,
 * entao quem serializa ausencia como `null` tinha a notificacao aceita e nao
 * pode passar a ser recusado. Pelo mesmo motivo estes campos NAO levam `min(1)`:
 * `""` era tratado como ausente, nao como invalido. `optionalString` tambem
 * devolve `val.trim()` (linha 87) e nao tem `maxLength` nenhum, dai o `.trim()`
 * e a ausencia de `.max(...)`. O que ele ja recusava — valor de outro tipo —
 * segue recusado aqui.
 */
const textoAcessorio = z.string().trim().nullish();

/**
 * `entity` ausente vale "entrega" (`parse.ts:54`), e `""` cai no mesmo caminho
 * porque `optionalString` o trata como ausente — por isso o literal vazio entra
 * na uniao em vez de um enum puro, que recusaria um corpo que hoje e aceito.
 *
 * O `.trim()` vem ANTES da uniao (`.pipe`) porque `optionalString` entregava o
 * valor ja aparado ao `includes` de `parse.ts:55`. Medido: `" entrega "` era
 * ACEITO e o schema recusava com `invalid_union` em `data.entity`.
 */
const entidade = z
  .string()
  .trim()
  .pipe(z.union([z.enum(["entrega", "coleta"]), z.literal("")]))
  .nullish();

/** Campos da mudanca de status (`parse.ts:58-71`). */
const dadosDeStatus = z
  .object({
    entity: entidade,
    /** `requireString`: o id chega aqui mesmo quando a entidade e coleta. */
    entrega_id: textoObrigatorio,
    coleta_id: textoAcessorio,
    /** Sem ele a notificacao nao casa webhook nenhum e morre em silencio. */
    new_status: textoObrigatorio,
    old_status: textoAcessorio,
    numero_entrega: textoAcessorio,
    numero_coleta: textoAcessorio,
    codigo_rastreamento: textoAcessorio,
  })
  .passthrough();

/** Reenvio (`parse.ts:44-50`): so o id da entrega ja gravada. */
const dadosDeReenvio = z
  .object({ delivery_id: textoObrigatorio })
  .passthrough();

const acoes = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("notify_status_change"),
      data: dadosDeStatus,
    })
    .passthrough(),
  z
    .object({
      action: z.literal("redeliver"),
      data: dadosDeReenvio,
    })
    .passthrough(),
  /** `list_webhooks` nao le `data`; se vier, passa pelo passthrough. */
  z.object({ action: z.literal("list_webhooks") }).passthrough(),
]);

/**
 * `discriminatedUnion` compara o discriminador cru, mas quem recusava ate aqui
 * era `requireEnum` -> `requireString`, que compara `val.trim()`
 * (`_shared/validate.ts:95,43`). Medido: `action: " list_webhooks "` era ACEITO
 * e o schema recusava com `invalid_union_discriminator`. O `.trim()` entra antes
 * da uniao, nao dentro dela, e o erro de `action` segue com `path: ["action"]`.
 */
export const v1 = z.preprocess((valor) => {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) {
    return valor;
  }
  const corpo = valor as Record<string, unknown>;
  if (typeof corpo.action !== "string") return valor;
  return { ...corpo, action: corpo.action.trim() };
}, acoes);

export type Input = z.infer<typeof acoes>;
