/**
 * Contrato v1 do `secure-store`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceita hoje: so `action` e
 * `value`, os dois unicos campos lidos (`index.ts` desestrutura
 * `const { action, value } = body`). Quem recusava ate aqui eram dois `if` no
 * proprio `index.ts`, que ja respondiam 422 no envelope do catalogo, porem
 * montado na mao (`respostaContrato`), sem `requestId` e sem
 * `X-Contract-Version`. O schema recusa o MESMO conjunto e a resposta passa a
 * sair pelo `fail` de `_shared/contracts/respond.ts`.
 *
 * `.passthrough()`: nenhuma outra chave do corpo e lida, entao chave extra nunca
 * derrubou a requisicao e nao pode passar a derrubar.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Unica fonte das acoes aceitas. Vivia em `index.ts` e saiu de la junto com o
 * `if` que a consultava, para o enum nao existir em dois arquivos.
 */
export const ACOES = ["encrypt", "decrypt"] as const;

/**
 * Teto do texto cifrado/decifrado. Medido no handler antes da ligacao:
 * `value.length > 8192`. Esta funcao nao tem teto de corpo
 * (`req.json()` cru), entao nao ha outro limite de onde herdar.
 */
export const MAX_VALUE = 8192;

export const v1 = z
  .object({
    /**
     * SEM `.trim()` antes do enum. Medido no handler: a comparacao era
     * `ACOES.includes(action)` sobre o valor CRU, sem aparar — `" encrypt"`
     * com espaco em volta era RECUSADO. Aparar aqui passaria a ACEITAR um corpo
     * que hoje e recusado, e o contrato so pode mudar o formato da recusa.
     *
     * Obrigatorio e nao `.nullish()`: `null` caia em `typeof action !== "string"`
     * e ja era recusado.
     */
    action: z.enum(ACOES),
    /**
     * SEM `.trim()`, ao contrario de `requireString`: o handler media
     * `value.length` no texto CRU (`value.length === 0 || value.length > 8192`).
     * Consequencia medida: `"   "` (tres espacos) era ACEITO e cifrado, e
     * `.trim().min(1)` passaria a recusa-lo. Pelo mesmo motivo o teto de 8192
     * mede o texto cru: um valor de 8192 com espaco no fim era aceito.
     *
     * `z.string()` seco, sem coercao: o handler exigia `typeof value === "string"`,
     * entao numero, array e objeto ja eram recusados — nada a reproduzir.
     */
    value: z.string().min(1).max(MAX_VALUE),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
