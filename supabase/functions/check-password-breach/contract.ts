/**
 * Contrato v1 do `check-password-breach`.
 *
 * Congela o que o handler JA aceita hoje, nada mais: so `prefix`, os 5 primeiros
 * digitos hexadecimais do SHA-1 da senha (k-anonymity — a senha completa nunca
 * chega aqui). Medido em `index.ts` antes da ligacao: a unica guarda era
 * `!prefix || typeof prefix !== "string" || !/^[0-9A-Fa-f]{5}$/.test(prefix)`,
 * que devolvia 400 com texto livre. O conjunto recusado e o mesmo; muda so o
 * formato (422 `VALIDATION_FAILED` com `fields[].path`).
 *
 * Decisoes medidas contra aquele `if`:
 *   - SEM `.trim()`. O handler testava o regex no valor CRU, entao `" ABCDE"` ja
 *     era recusado (o regex e ancorado e o espaco conta). Aparar aqui passaria a
 *     ACEITAR o que era recusado e ainda mudaria o valor que vai para a HIBP.
 *     Esta e a excecao da regra do `.trim()`: ela vale para quem media o texto
 *     aparado (`requireString`), e aqui ninguem aparava.
 *   - SEM `.min(1)` e SEM `.max(N)`. O proprio regex ja fixa o tamanho em 5, e um
 *     teto extra geraria um segundo objeto em `fields[]` com o mesmo path para
 *     `""` — o front mostraria duas mensagens no mesmo campo. Com so o regex,
 *     `""`, `"ABC"` e `"ABCDEF"` saem com UM erro em `prefix`.
 *   - `.passthrough()`: o handler le somente `prefix` e ignora o resto do corpo,
 *     logo chave extra nunca derrubou a requisicao — recusa-la agora quebraria
 *     quem ja manda campo a mais.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Unica fonte do formato do prefixo. Fica aqui, e nao duplicada em `index.ts`:
 * o `if` que carregava a copia saiu quando o schema passou a recusar exatamente
 * o mesmo conjunto.
 */
export const PREFIXO_SHA1 = /^[0-9A-Fa-f]{5}$/;

export const v1 = z
  .object({
    prefix: z
      .string()
      .regex(PREFIXO_SHA1, "prefix deve ter 5 digitos hexadecimais"),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
