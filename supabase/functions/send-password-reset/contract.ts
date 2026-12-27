/**
 * Contrato v1 do `send-password-reset`.
 *
 * Congela EXATAMENTE o corpo que o handler ja consome hoje: so `requestId`.
 * Nenhum outro campo do corpo e lido em `index.ts` (o e-mail sai da linha de
 * `password_reset_requests`, nao do corpo), entao nenhum outro entra aqui.
 *
 * A recusa antiga era um `if (!requestId)` solto, respondendo 400
 * `{"error":"Request ID is required"}`. O conjunto recusado continua o mesmo —
 * medido valor a valor contra aquele `if`:
 *   - ausente, `null` e `""` eram falsy e ja caiam no 400; agora saem no 422 do
 *     envelope unico, com `fields[0].path === "requestId"`;
 *   - sem `.max()`: o campo nunca teve teto de tamanho, e a funcao nao tem teto
 *     de corpo (le com `req.json()`, sem `lerCorpoCru`) — inventar um aqui
 *     recusaria corpo que hoje passa;
 *   - sem `.trim()`: diferente de `requireString`, o `if` nao aparava nada. Um
 *     `" <uuid> "` ia cru para `.eq("id", ...)` e nao casava com linha nenhuma
 *     (404). Aparar aqui faria esse mesmo corpo ACHAR a linha e DISPARAR o
 *     e-mail de reset — ampliar o que e aceito, num fluxo de recuperacao de
 *     senha, nao e migracao de envelope. Por isso `"   "` tambem segue aceito
 *     pelo schema e terminando em 404, como antes;
 *   - sem `.uuid()` nem regex: `id` e UUID na tabela
 *     (`supabase/migrations/20251231024516_*.sql:3`), mas o handler nunca
 *     exigiu formato — texto que nao e uuid morria no 404 "Reset request not
 *     found". Exigir uuid aqui mudaria de camada a recusa de um caso que o
 *     handler ja tratava.
 *
 * `z.union` com `transform`, e nao `z.string()` seco, porque o handler repassa
 * o valor a `.eq("id", requestId)` e o postgrest-js monta o filtro por
 * interpolacao de template —
 * `node_modules/@supabase/postgrest-js/src/PostgrestFilterBuilder.ts:196`:
 * `` `eq.${value}` ``. Medido em 2026-12-26: isso faz `{"requestId":["<uuid>"]}`
 * virar `id=eq.<uuid>`, ou seja, um array de um elemento JA ACHAVA a linha e JA
 * disparava o e-mail. `z.string()` sozinho passaria a recusar esse corpo. O
 * `transform` reproduz a mesma coercao (`String(valor)`) e entrega ao handler o
 * texto que a query usaria de qualquer forma, entao a consulta sai identica.
 * Numero, booleano e objeto continuam fora: nao sao coagidos para nada que case
 * com um UUID (`String(12345)`, `"true"`, `"[object Object]"`), hoje terminam em
 * 404 e agora terminam em 422 — muda o status da recusa, nao o conjunto do que
 * conclui o envio.
 *
 * `.passthrough()`: o handler le so `requestId` e ignora o resto do corpo —
 * chave extra nunca derrubou a requisicao e nao pode passar a derrubar.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

export const v1 = z
  .object({
    requestId: z
      .union([z.string(), z.array(z.unknown())], {
        errorMap: () => ({ message: "requestId e obrigatorio" }),
      })
      // Mesma coercao que `.eq("id", ...)` ja aplicava ao montar a URL.
      .transform((valor) => (typeof valor === "string" ? valor : String(valor)))
      // Um erro so por campo: o `pipe` so roda depois de a uniao passar, entao
      // `12345` sai com um unico objeto em `fields[]`, no path `requestId`.
      .pipe(z.string().min(1, "requestId e obrigatorio")),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
