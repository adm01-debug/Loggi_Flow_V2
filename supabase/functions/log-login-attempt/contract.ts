/**
 * Contrato v1 do `log-login-attempt`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceitava, medido em `index.ts`
 * antes desta ligacao (linhas 30-48): quem recusava era um `if` inline que
 * exigia duas coisas — `email` texto com conteudo e `success` boolean — e
 * tolerava todo o resto, devolvendo 400 com `{"error":"email (string) and
 * success (boolean) are required"}`, um texto livre sem campo nenhum. A mesma
 * recusa passa a sair no envelope unico de `_shared/contracts` (422
 * `VALIDATION_FAILED` com `fields[].path`). O CONJUNTO do que e recusado nao
 * muda; so o formato.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * `email`: `index.ts:32` so aceitava `typeof === "string"` e gravava
 * `corpo.email.trim()`; `index.ts:38` recusava quando o aparado ficava vazio. O
 * `.trim()` do Zod transforma ANTES de medir, entao `min(1)` sozinho recusa ""
 * e "   " (os dois casos do antigo `!email`) e entrega ao insert o mesmo texto
 * aparado de antes — um erro so por campo, sem `.refine` de so-espacos.
 *
 * SEM `.max(...)`: esta funcao nunca mediu comprimento de `email` (nao ha
 * `maxLength` em lugar nenhum dela) e le o corpo com `req.json()` cru, sem teto
 * de corpo de onde herdar um limite de sanidade. Medido no handler antigo: um
 * e-mail de 500 caracteres era ACEITO. Teto que o handler nao tinha nao se
 * inventa aqui.
 */
const email = z.string().trim().min(1, "email nao pode ser vazio");

/**
 * `success`: `index.ts:38` recusava com `typeof success !== "boolean"`, sem
 * coercao nenhuma — medido: "true" (texto), 1 e `null` ja eram recusados. Por
 * isso `z.boolean()` seco, e nao `z.union([...]).transform(...)`: aqui nao ha
 * coercao antiga a reproduzir.
 */
const success = z.boolean();

/**
 * `user_agent` e `failure_reason` sao `z.unknown()` de proposito, NAO
 * `z.string()`: o handler passa os dois pela funcao `texto()` (`index.ts:35`),
 * que devolve `null` para qualquer valor que nao seja texto com conteudo.
 * Medido no handler antigo: `{"user_agent":{"a":1}}` e
 * `{"failure_reason":123}` eram ACEITOS e a linha era gravada com `null` na
 * coluna. Tipa-los como string passaria a RECUSAR requisicao que hoje grava.
 * `z.unknown()` ja aceita ausencia e `null`, entao `.nullish()` seria redundante.
 *
 * Ficam declarados — e nao apenas cobertos pelo `.passthrough()` — para o
 * contrato dizer por escrito que sao tolerantes de proposito, nao esquecidos.
 */
export const v1 = z
  .object({
    email,
    success,
    user_agent: z.unknown(),
    failure_reason: z.unknown(),
  })
  // `.passthrough()`, nao `.strict()`: o handler le chave por chave e ignora o
  // resto do corpo. `ip_address` e o caso vivo disso — o cliente ainda manda, e
  // desde `index.ts:95` o valor gravado vem do header, nao do corpo. Chave
  // extra nunca derrubou a requisicao e nao pode passar a derrubar.
  .passthrough();

export type Input = z.infer<typeof v1>;
