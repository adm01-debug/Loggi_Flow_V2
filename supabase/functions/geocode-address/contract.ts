/**
 * Contrato v1 do `geocode-address`.
 *
 * Congela o que o handler JA consome hoje: so `address`, um texto. Nenhum outro
 * campo do corpo e lido em `index.ts`, entao nenhum outro entra como obrigatorio.
 *
 * Os limites sao os mesmos que o antigo `validarEndereco` (`index.ts`) aplicava
 * quando a recusa era um 422 proprio desta funcao — nada aqui aperta o contrato:
 *   - vazio ou so espaco e recusado (o antigo `invalid_length`);
 *   - o teto de 300 e medido no texto JA APARADO, porque era assim que
 *     `validarEndereco` media: um endereco de 300 com espaco sobrando no fim era
 *     aceito, e `z.string().max(300)` sem `.trim()` o recusaria. O `.trim()` do
 *     Zod transforma antes de medir, entao mede o mesmo texto de antes e ja
 *     recusa "   " sozinho — por isso ha um erro so por campo, e nao dois;
 *   - sem letra nem numero e recusado (o antigo `invalid_format`), porque lixo
 *     consome a cota de 1 consulta/segundo do Nominatim para todo mundo.
 *
 * `.passthrough()`: o handler le so `address` e ignora o resto do corpo, logo
 * chave extra nao pode derrubar a requisicao — recusa-la agora quebraria quem ja
 * manda campo a mais.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Unica fonte do teto (o Nominatim recusa acima disso). A copia que vivia em
 * `index.ts` saiu junto com o `validarEndereco`, que ficou inalcancavel depois
 * que o schema passou a recusar exatamente o mesmo conjunto.
 */
export const MAX_ADDRESS = 300;

export const v1 = z
  .object({
    // `superRefine` com `return`, e nao tres `.refine` encadeados: medido em
    // 2026-12-26, o Zod roda todo refinement mesmo com o valor ja sujo, entao
    // `{"address":""}` saia com DOIS objetos em `fields`, ambos com path
    // "address" (um deles dizendo "sem conteudo" para string vazia). Quem monta
    // a mensagem do formulario por campo recebia duas.
    address: z
      .string()
      .trim()
      .superRefine((v, ctx) => {
        if (v.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_small,
            minimum: 1,
            type: "string",
            inclusive: true,
            message: "address nao pode ser vazio",
          });
          return;
        }
        if (v.length > MAX_ADDRESS) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_big,
            maximum: MAX_ADDRESS,
            type: "string",
            inclusive: true,
            message: `address ate ${MAX_ADDRESS} caracteres`,
          });
          return;
        }
        if (!/[a-zA-Z0-9]/.test(v)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "address sem conteudo",
          });
        }
      }),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
