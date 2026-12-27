/**
 * Contrato v1 do `send-cotacao-email`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceitava: os quatro campos que
 * `parseRequest` exigia (`to`, `transportadora`, `origem`, `destino`) e os
 * quatro opcionais que `montarHtml` so imprime quando vem preenchidos
 * (`peso_kg`, `volumes`, `valor_mercadoria`, `observacoes`). Nenhum outro campo
 * do corpo era lido.
 *
 * Medido em `index.ts` (versao anterior a esta ligacao) sobre
 * `_shared/validate.ts:15-42`:
 *   - `requireString` apara ANTES de comparar com `maxLength`, entao os tetos
 *     (320 em `to`, 200 em transportadora/origem/destino, 50 nos numericos de
 *     texto, 2000 em `observacoes`) medem o texto JA APARADO. Por isso cada
 *     campo usa `.trim()` do Zod, que transforma antes de medir — um valor de
 *     200 com espaco sobrando no fim era aceito e `z.string().max(200)` sem
 *     `.trim()` o recusaria;
 *   - `.trim()` + comprimento minimo 1 ja recusa "   " sozinho, que era o que
 *     `requireString` fazia com `val.trim().length === 0`. Nao ha `.refine`
 *     extra para espaco em branco;
 *   - o `to` e conferido contra o MESMO regex de antes, e na mesma ordem
 *     (vazio, teto, formato), porque a ordem decide qual mensagem sai.
 *
 * Opcionais: `parseRequest` tratava `undefined`, `null` e `""` como campo
 * ausente e so entao chamava `requireString`. Logo `{"peso_kg": null}` e
 * `{"peso_kg": ""}` eram ACEITOS (o e-mail saia sem a linha de peso), enquanto
 * `{"peso_kg": "   "}` era recusado. `.nullish()` sozinho recusaria `""` no
 * comprimento minimo, entao o `z.preprocess` abaixo reproduz a coercao do
 * handler: `null` e `""` viram `undefined`, o resto segue para a mesma
 * validacao de texto de antes.
 *
 * `.passthrough()`: o handler le so estes oito campos e ignora o resto do
 * corpo, entao chave extra nunca derrubou a requisicao — recusa-la agora
 * quebraria quem ja manda campo a mais.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Unica fonte dos tetos e do formato de e-mail. As copias que viviam em
 * `index.ts` sairam junto com `parseRequest`, que ficou inalcancavel depois que
 * o schema passou a recusar exatamente o mesmo conjunto.
 */
export const MAX_TO = 320;
export const MAX_PARTE = 200;
export const MAX_NUMERO_TEXTO = 50;
export const MAX_OBSERVACOES = 2000;
export const EMAIL = /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/;

/**
 * Texto obrigatorio com um erro SO por campo: `superRefine` com `return` apos o
 * primeiro problema. Tres `.refine` encadeados rodariam todos mesmo com o valor
 * ja sujo e colocariam dois objetos com o mesmo `path` em `fields[]`, que o
 * front nao sabe exibir.
 */
function textoObrigatorio(nome: string, max: number, formato?: RegExp) {
  return z
    .string()
    .trim()
    .superRefine((v, ctx) => {
      if (v.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_small,
          minimum: 1,
          type: "string",
          inclusive: true,
          message: `${nome} nao pode ser vazio`,
        });
        return;
      }
      if (v.length > max) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_big,
          maximum: max,
          type: "string",
          inclusive: true,
          message: `${nome} ate ${max} caracteres`,
        });
        return;
      }
      if (formato && !formato.test(v)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${nome} em formato invalido`,
        });
      }
    });
}

/** Opcional como o handler tratava: ausente, `null` e `""` sao o mesmo nada. */
function textoOpcional(nome: string, max: number) {
  return z.preprocess(
    (v) => (v === null || v === "" ? undefined : v),
    textoObrigatorio(nome, max).optional(),
  );
}

export const v1 = z
  .object({
    to: textoObrigatorio("to", MAX_TO, EMAIL),
    transportadora: textoObrigatorio("transportadora", MAX_PARTE),
    origem: textoObrigatorio("origem", MAX_PARTE),
    destino: textoObrigatorio("destino", MAX_PARTE),
    peso_kg: textoOpcional("peso_kg", MAX_NUMERO_TEXTO),
    volumes: textoOpcional("volumes", MAX_NUMERO_TEXTO),
    valor_mercadoria: textoOpcional("valor_mercadoria", MAX_NUMERO_TEXTO),
    observacoes: textoOpcional("observacoes", MAX_OBSERVACOES),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
