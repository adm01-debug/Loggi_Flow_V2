/**
 * Contrato v1 do `push-send`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceita hoje. Quem recusava ate
 * aqui era o `if` de `index.ts` que exigia `typeof body.title === "string" &&
 * typeof body.body === "string"` e devolvia 400 com texto livre
 * (`{"error":"title and body (string) are required"}`); o schema passa a
 * responder no envelope unico (422 `VALIDATION_FAILED` com `fields[].path`),
 * recusando o MESMO conjunto.
 *
 * Medido em 2026-12-26 contra o handler anterior (Bearer igual a
 * SUPABASE_SERVICE_ROLE_KEY, rede stubada):
 *   - `{"title":"","body":""}` -> 503 (VAPID ausente), ou seja ACEITO. Por isso
 *     `title` e `body` sao `z.string()` secos: sem `.min(1)`, sem `.trim()` e
 *     sem `.max(...)`. `.trim()` aqui seria pior que inutil — o valor vai cru
 *     para o `payload` da notificacao (`index.ts`), entao aparar mudaria o texto
 *     que chega no celular.
 *   - `{"action":"public-key"}` -> 503 `vapid_not_configured`: esse ramo
 *     responde ANTES de olhar `title`/`body`, logo nao pode exigir nenhum dos
 *     dois.
 *   - `{"action":" public-key "}` -> 400: o handler compara com `===`, sem
 *     aparar, e o corpo cai na exigencia de `title`/`body`. O schema compara do
 *     mesmo jeito; aparar o discriminador aqui ACEITARIA um corpo que hoje e
 *     recusado.
 *   - `{"title":"a","body":"b","icon":123,"badge":null,"url":7,"data":5,
 *     "userId":9}` -> 503, ACEITO: o handler le esses campos sem conferir tipo
 *     (`body.icon ?? "/icon-192.png"`, `...(body.data ?? {})`,
 *     `body?.userId ?? null`). Por isso eles ficam fora do schema, debaixo do
 *     `.passthrough()`, e nenhum teto de tamanho e inventado para eles.
 *   - `null`, `[]`, `"oi"` e JSON invalido -> 400 hoje. `z.object` recusa os
 *     tres por tipo (path `(raiz)`); o JSON invalido continua virando `null` no
 *     `req.json().catch(() => null)` do handler e cai no mesmo caminho.
 *
 * Nota para o registro do harness (`_shared/harnessContrato/contratoDeEntrada.ts`):
 * `title` e `body` entram como `tipo: "array"`, nao `"string"`. Medido: com
 * `"string"` o gerador injeta `""`, que esta funcao ACEITA hoje, e os dois casos
 * "texto vazio" reprovam; com `"array"` ele injeta `{nao:"array"}`, `null` e
 * `[]` — os tres sao nao-texto e viram 422 no proprio campo.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/** Ramo que so pede a chave publica VAPID (`index.ts`, ficha 05-06). */
const ACAO_CHAVE_PUBLICA = "public-key";

/**
 * `superRefine` com um `addIssue` por campo, e nao dois `.refine` encadeados no
 * mesmo caminho: o front monta a mensagem por campo e dois objetos em `fields`
 * com o mesmo `path` o confundem. `title` e `body` sao campos DIFERENTES, entao
 * um corpo `{}` sai com um erro para cada um — o que o antigo 400 nao conseguia
 * dizer, porque era uma frase so.
 */
export const v1 = z
  .object({})
  .passthrough()
  .superRefine((corpo, ctx) => {
    const valores = corpo as Record<string, unknown>;
    // Ramo da chave publica: o handler retorna antes do resto do corpo existir.
    if (valores.action === ACAO_CHAVE_PUBLICA) return;
    for (const nome of ["title", "body"] as const) {
      const valor = valores[nome];
      if (typeof valor !== "string") {
        ctx.addIssue({
          code: z.ZodIssueCode.invalid_type,
          expected: "string",
          received: z.getParsedType(valor),
          path: [nome],
          message: `${nome} e obrigatorio (texto)`,
        });
      }
    }
  });

export type Input = z.infer<typeof v1>;

/**
 * Schema do corpo para o OpenAPI (`scripts/contracts/gen-openapi.mjs`): os dois
 * ramos que o `superRefine` de `v1` escolhe. O `v1` e um objeto frouxo com
 * `superRefine`, que `z.toJSONSchema` descreve como `{}` — medido em
 * 2026-12-26: sem este export o `PushSendInput` publicado saia
 * `{"type":"object","properties":{},"additionalProperties":{}}`, ou seja
 * "qualquer objeto serve", o oposto do que o handler faz.
 *
 * Os dois ramos ficam `passthrough` porque o handler nao confere tipo de
 * `icon`, `badge`, `url`, `data` nem `userId` — publicar um teto ou um tipo
 * para eles anunciaria uma recusa que nao existe.
 */
export const v1OpenAPI = z.union([
  z.object({ action: z.literal(ACAO_CHAVE_PUBLICA) }).passthrough(),
  z.object({ title: z.string(), body: z.string() }).passthrough(),
]);
