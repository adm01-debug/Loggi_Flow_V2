/**
 * Contrato v1 do `validate-login`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceita hoje. Quem recusava ate
 * aqui era um `if (!email)` solto (`index.ts`, antes desta etapa), que devolvia
 * 400 `{error:"Email is required"}` — texto proprio, sem `fields`, sem
 * `version`. O schema recusa o mesmo conjunto e passa a responder no envelope
 * unico (`422 VALIDATION_FAILED` com `fields[].path`).
 *
 * O handler le do corpo so `email` e `user_agent` (`index.ts`). `ip_address`
 * aparecia na interface antiga mas NAO era lido: o IP vem do header pelo
 * `ipDoRequest`, justamente para o cliente nao escolher o proprio IP. Por isso
 * ele nao entra aqui: segue chegando e sendo ignorado pelo `.passthrough()`.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * `z.unknown()` + `superRefine`, e NAO `z.string().trim().min(1)`.
 *
 * Medido em 2026-12-26 no handler real (fetch stubado devolvendo `[]`, caminho
 * feliz = 200 `{allowed:true}`): a unica recusa era a falsidade do valor.
 * ACEITOS hoje, todos com 200: `"   "` (so espacos), `12345`, `true`, `{}`,
 * `[]`, texto de 600 caracteres. RECUSADOS com 400: ausente, `null`, `""`, `0`
 * e `false` — ou seja, `!email`.
 *
 * Logo:
 *  - sem `.trim().min(1)`: o handler nunca aparou nada, e `"   "` e truthy;
 *    exigir conteudo transformaria em 422 um corpo que hoje devolve 200;
 *  - sem `.max(N)`: nao havia teto nenhum (600 caracteres passam) e esta funcao
 *    tambem nao tem teto de corpo — `req.text()` cru, sem `lerCorpoCru`, entao
 *    nao ha de onde herdar um limite;
 *  - sem `z.string()`: tipo trocado era aceito e o valor so ia para o
 *    `redact()` do log e para colunas `text` de `login_attempts` /
 *    `geo_blocked_attempts`, gravadas apenas quando a tentativa e bloqueada.
 *
 * Um `addIssue` so, com `return` logo depois, para o campo nunca sair duas
 * vezes em `fields[]`. Medido: o `path` do erro e `email` tambem quando a chave
 * esta ausente (o `superRefine` roda com `undefined`).
 */
const emailTruthy = z.unknown().superRefine((valor, ctx) => {
  if (!valor) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "email e obrigatorio",
    });
    return;
  }
});

export const v1 = z
  .object({
    email: emailTruthy,
    /**
     * Lido e gravado como veio, sem validacao nenhuma no handler: medido,
     * `7`, `null` e `{x:1}` devolviam 200. `z.unknown()` ja aceita ausente e
     * `null`, que e o que `.nullish()` faria num campo tipado.
     */
    user_agent: z.unknown(),
  })
  // O handler ignora o resto do corpo (`ip_address` inclusive): medido, chave
  // extra devolvia 200, entao recusa-la agora quebraria quem ja chama assim.
  .passthrough();

export type Input = z.infer<typeof v1>;
