/**
 * Contrato v1 do `freight-quote-for-gifts`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceita hoje: quem recusava ate
 * aqui era o `validarPedido` de `contrato.ts:126-185`, que responde 400
 * `{ error: "invalid_request", message }` — um texto livre, um campo so. O
 * schema reproduz regra por regra aquelas checagens e passa a responder no
 * envelope unico de `_shared/contracts` (422 `VALIDATION_FAILED` com
 * `fields[].path`). Muda o FORMATO da recusa, nao o conjunto do que e recusado.
 *
 * Nada de `.trim()` aqui: o handler nao apara nada antes de medir. `CEP` e
 * `DATA_ISO` sao testados contra o valor CRU (`contrato.ts:132,169`), entao
 * `" 01000-000"` era recusado hoje e segue recusado; aparar aqui ACEITARIA um
 * corpo que a producao nega, o que e mudar o conjunto na outra direcao. Nao ha
 * `requireString` nenhum nesta funcao de onde herdar aparo ou teto de texto.
 *
 * `.passthrough()` em todos os objetos: `validarPedido` le campo a campo e
 * ignora o resto (`contrato.ts:130,147`), logo chave extra — no corpo ou dentro
 * de um volume — nunca derrubou a requisicao e nao pode passar a derrubar.
 *
 * Os formatos e o teto vem de `./limites.ts` em vez de serem redigitados aqui:
 * duas copias do mesmo `/^\d{5}-\d{3}$/` ou do mesmo 500 divergem na primeira
 * manutencao. NAO de `./contrato.ts`: medido, aquele caminho arrasta
 * `_shared/logger.ts` (`export enum LogLevel`) e faz
 * `scripts/contracts/gen-openapi.mjs` quebrar com
 * `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX` (o Node le este arquivo em modo
 * strip-only). `contrato.ts` reexporta os mesmos simbolos de `./limites.ts`.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { CEP, DATA_ISO, MAX_VOLUMES, dataExiste } from "./limites.ts";

/**
 * Paridade com `positivo` (`contrato.ts:118`): `typeof v === "number" &&
 * Number.isFinite(v) && v > 0`. NAO e `z.number().positive().finite()`: o Zod
 * roda TODOS os checks de `ZodNumber` e acumula, entao `-Infinity` sairia com
 * dois objetos em `fields[]` no MESMO path (`not_finite` e `too_small`) e a
 * tela que monta a mensagem por campo mostraria duas. Com `superRefine` +
 * `return` ha um erro por campo, como no handler, que devolvia uma mensagem so.
 *
 * `NaN` nao chega ao refinement: `z.number()` ja o recusa como `invalid_type`
 * — um issue so, e o handler tambem o recusava (`Number.isFinite(NaN)` e
 * false). String numerica ("100") segue recusada: `positivo` exige
 * `typeof === "number"`, nao ha coercao nenhuma a reproduzir.
 */
function numeroPositivo(campo: string) {
  return z.number().superRefine((v, ctx) => {
    if (!Number.isFinite(v)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${campo}: deve ser um número finito maior que zero`,
      });
      return;
    }
    if (v <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_small,
        minimum: 0,
        type: "number",
        inclusive: false,
        message: `${campo}: deve ser maior que zero`,
      });
    }
  });
}

/**
 * Medida de volume: so precisa ser positiva e finita. O handler nao exige
 * inteiro aqui (`contrato.ts:148-152` chama so `positivo`), entao 36.5 cm era
 * ACEITO e continua aceito — teto ou arredondamento que o handler nao tinha
 * nao se inventa.
 */
const medidaEmCm = (campo: string) => numeroPositivo(campo);

/**
 * `weight_g`: `!positivo(v.weight_g) || !Number.isInteger(v.weight_g)`
 * (`contrato.ts:153`) — uma condicao composta com UMA mensagem. Por isso um
 * unico `addIssue`, e nao tres: o envelope cita `volumes.<i>.weight_g` uma vez,
 * igual ao texto de antes.
 */
const gramasInteiras = z.number().superRefine((v, ctx) => {
  if (!Number.isFinite(v) || v <= 0 || !Number.isInteger(v)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "weight_g: deve ser inteiro maior que zero (gramas)",
    });
  }
});

/**
 * O handler faz `(bruto ?? {}) as Record<string, unknown>` (`contrato.ts:147`):
 * volume `null` virava objeto vazio e era recusado na primeira medida, com
 * `volumes.<i>.height_cm` na mensagem. Aqui o Zod recusa o item inteiro em
 * `volumes.<i>` (`invalid_type`). O corpo continua recusado — so o `path` ficou
 * mais honesto: quem errou foi o item, nao a medida.
 */
const volume = z
  .object({
    height_cm: medidaEmCm("height_cm"),
    width_cm: medidaEmCm("width_cm"),
    length_cm: medidaEmCm("length_cm"),
    weight_g: gramasInteiras,
  })
  .passthrough();

export const v1 = z
  .object({
    origin_cep: z
      .string()
      .regex(CEP, "origin_cep: o CEP deve estar no formato 00000-000"),
    destination_cep: z
      .string()
      .regex(CEP, "destination_cep: o CEP deve estar no formato 00000-000"),
    declared_value_brl: numeroPositivo("declared_value_brl"),
    volumes: z
      .array(volume)
      .min(1, "volumes: precisa de ao menos um item")
      .max(MAX_VOLUMES, `volumes: no máximo ${MAX_VOLUMES} itens`),
    /**
     * `.optional()`, NAO `.nullish()`: o handler so pula a checagem quando o
     * campo e `undefined` (`contrato.ts:166`), e `null` caia em
     * `typeof d.ready_date !== "string"` e era RECUSADO. Aceitar `null` agora
     * seria alargar o contrato sem pedido do dono; o Gifts, unico chamador,
     * omite o campo quando nao ha data (nao manda `null`).
     *
     * `superRefine` com `return`, e nao dois `.refine` encadeados: "2026-02-30"
     * falharia so em `dataExiste` e "30/12/2026" so no formato, mas um valor que
     * quebrasse os dois renderia dois objetos com o mesmo `path`.
     */
    ready_date: z
      .string()
      .superRefine((v, ctx) => {
        if (!DATA_ISO.test(v)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "ready_date: deve ser uma data AAAA-MM-DD que existe",
          });
          return;
        }
        if (!dataExiste(v)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "ready_date: deve ser uma data AAAA-MM-DD que existe",
          });
        }
      })
      .optional(),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
