/**
 * Contrato v1 do `smart-carrier-selection`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceita hoje. A recusa era de
 * `parse.ts` (`requireString`/`requireNumber`/`optionalString` de
 * `_shared/validate.ts`), que respondia 422 no envelope antigo
 * `{error, field, message}`; o que muda aqui e so o FORMATO da recusa.
 *
 * Medido em `parse.ts` e em `_shared/validate.ts` (2026-12-27):
 *
 * - `estado_destino` (`parse.ts:26-30`): `requireString` com
 *   `minLength: 2, maxLength: 2, pattern: /^[A-Za-z]{2}$/`, medidos sobre o
 *   texto JA APARADO (`validate.ts:34`) — `" sp "` era aceito e virava `"SP"`.
 *   Por isso `.trim()` do Zod, que transforma antes de medir: `z.string()
 *   .max(2)` sem trim recusaria `" sp "`, que hoje passa. O `.trim()` ja cobre
 *   `"   "` (o antigo `val.trim().length === 0`), entao nao ha refine extra para
 *   so-espaco e sai um erro so por campo.
 *
 * - `peso_kg` (`parse.ts:49-62`): `requirePesoKg` exige numero OU string nao
 *   vazia (array, boolean, null e objeto ja eram recusados ANTES da conversao),
 *   e `requireNumber` roda `Number(raw)` na string e exige `>= 0` finito. Logo
 *   `"12.5"` e `" 12 "` sao aceitos hoje e seguem aceitos: a uniao reproduz a
 *   coercao em vez de um `z.number()` seco, que recusaria quem manda texto.
 *
 * - `urgencia` e `tipo_carga` (`parse.ts:32-33`): `optionalString` devolve
 *   `undefined` para ausente, `null` e `""`, e recusa o que nao e string. Daqui
 *   o `.nullish()` (nao `.optional()`): quem serializa ausencia como `null`
 *   tinha a cotacao processada antes do schema. Sem `.max()`: `optionalString`
 *   nao recebe `maxLength` nenhum, e teto que o handler nao tinha nao se
 *   inventa.
 *
 * - `regras` (`parse.ts:79-101`): `parseRegrasDePreferencia` IGNORA campo
 *   invalido de proposito ("regra e preferencia, nao requisito") e devolve
 *   `undefined` para qualquer valor que nao seja objeto. Nenhum valor de
 *   `regras` derruba a requisicao hoje, entao aqui ela e `z.unknown()`: tipar o
 *   interior passaria a recusar corpo que hoje e aceito.
 *
 * - `cep_destino`, `valor_nf` e `tipo_destinatario` (`index.ts:316-319`,
 *   `382-386`): lidos direto do corpo, sem validacao — valor de tipo errado
 *   vira `undefined` na cotacao. Ficam fora do schema pelo `.passthrough()`,
 *   pelo mesmo motivo de `regras`.
 *
 * `.passthrough()` e nao `.strict()`: o handler le chaves que `parse.ts` nem
 * olha e ignora o resto do corpo, logo chave extra nunca derrubou a requisicao.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/** Tamanho exato da UF, o mesmo que `parse.ts` passa a `requireString`. */
export const TAMANHO_UF = 2;

/**
 * UF: um erro so por campo (`superRefine` com `return`, nao `.refine`
 * encadeado), porque o front aponta o campo no formulario por `fields[].path` e
 * dois objetos com o mesmo `path` o confundem.
 */
const estadoDestino = z
  .string({
    required_error: "estado_destino is required and must be a non-empty string",
    invalid_type_error:
      "estado_destino is required and must be a non-empty string",
  })
  .trim()
  .superRefine((valor, ctx) => {
    if (valor.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_small,
        minimum: 1,
        type: "string",
        inclusive: true,
        message: "estado_destino is required and must be a non-empty string",
      });
      return;
    }
    if (valor.length < TAMANHO_UF) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_small,
        minimum: TAMANHO_UF,
        type: "string",
        inclusive: true,
        message: `estado_destino must be at least ${TAMANHO_UF} characters`,
      });
      return;
    }
    if (valor.length > TAMANHO_UF) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_big,
        maximum: TAMANHO_UF,
        type: "string",
        inclusive: true,
        message: `estado_destino must be at most ${TAMANHO_UF} characters`,
      });
      return;
    }
    if (!/^[A-Za-z]{2}$/.test(valor)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "estado_destino has invalid format",
      });
    }
  })
  // `requireString` devolve o texto aparado e `parse.ts` ainda aplica
  // `.toUpperCase()`; manter a mesma saida aqui evita que o schema entregue ao
  // handler algo diferente do que ele recebia antes.
  .transform((valor) => valor.toUpperCase());

/**
 * Peso: reproduz a coercao de `requirePesoKg` + `requireNumber`. `z.NEVER` apos
 * o primeiro problema para nao somar um segundo issue no mesmo `path`.
 */
const pesoKg = z
  .union([z.number(), z.string()], {
    errorMap: () => ({ message: "peso_kg is required and must be a number" }),
  })
  .transform((valor, ctx) => {
    const numero =
      typeof valor === "number"
        ? valor
        : valor.trim() === ""
          ? Number.NaN
          : Number(valor);
    if (!Number.isFinite(numero)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "peso_kg is required and must be a number",
      });
      return z.NEVER;
    }
    if (numero < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_small,
        minimum: 0,
        type: "number",
        inclusive: true,
        message: "peso_kg must be >= 0",
      });
      return z.NEVER;
    }
    return numero;
  });

export const v1 = z
  .object({
    estado_destino: estadoDestino,
    peso_kg: pesoKg,
    urgencia: z
      .string({ invalid_type_error: "urgencia must be a string" })
      .nullish(),
    tipo_carga: z
      .string({ invalid_type_error: "tipo_carga must be a string" })
      .nullish(),
    // Valor invalido e ignorado por `parseRegrasDePreferencia`, nunca recusado.
    regras: z.unknown(),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
