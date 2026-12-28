/**
 * Contrato v1 do `lalamove-tracking`.
 *
 * Congela o corpo que o handler JA aceita hoje, e nada alem. Quem recusava ate
 * aqui era `parse.ts` (`parseOrderId`/`parseDriverId` -> `requireString`), que
 * responde `validationErrorResponse` — 422 tambem (`_shared/validate.ts:118`),
 * mas no envelope antigo `{error, field, message}`, um campo so. Fora dos ids,
 * a recusa de `action` desconhecida era o `default:` do `switch`
 * (`index.ts:229`), um 400 `{"error":"Invalid action"}` sem campo nenhum. O
 * schema reproduz exatamente esse conjunto e passa a responder no envelope
 * unico de `_shared/contracts` (422 `VALIDATION_FAILED` com `fields[].path`).
 *
 * `action` e uniao discriminada porque cada valor le campos diferentes
 * (`index.ts:168-234`): `test` e o ping de diagnostico e nao le id nenhum,
 * `getOrderDetails` le so `orderId` e `getDriverLocation` le `orderId` e
 * `driverId`.
 *
 * Cada ramo e `.passthrough()`: o handler le campo por campo e ignora o resto
 * do corpo — inclusive o `useSandbox` que chamador antigo ainda manda e que
 * `index.ts:133-136` descarta de proposito —, entao chave extra nunca derrubou
 * a requisicao e nao pode passar a derrubar.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { ID_FORMAT, MAX_ID_LENGTH } from "./parse.ts";

/**
 * Mesma recusa de `requireString` com `{pattern: ID_FORMAT, minLength: 1,
 * maxLength: MAX_ID_LENGTH}` (`parse.ts:22-35`), na mesma ordem: vazio, depois
 * teto, depois formato.
 *
 * `.trim()` do Zod transforma ANTES de medir, que e como `requireString` media:
 * ele compara `val.trim()` (`_shared/validate.ts:27,33`) e devolve o texto
 * aparado (linha 48). Medido em 2026-12-27: `parseOrderId({orderId:" ABC "})`
 * devolve `"ABC"` — id com espaco em volta era ACEITO, e um `z.string()` sem
 * `.trim()` o recusaria pelo regex. Aparar tambem ja recusa `"   "` sozinho,
 * por isso nao ha `.refine` extra para "so espaco".
 *
 * `superRefine` com `return` apos o primeiro problema, e nao
 * `.min(1).max(N).regex(...)` encadeados: medido com zod 3.22.4, a cadeia roda
 * todos os checks e `{"orderId":""}` saia com DOIS objetos em `fields`, ambos
 * com path "orderId" (`too_small` + `invalid_string`). Quem monta a mensagem do
 * formulario por campo recebia duas para o mesmo campo.
 *
 * O teto e o formato ficam so em `parse.ts`, que ja os exportava e segue sendo
 * a unica fonte (nenhuma constante duplicada aqui).
 */
function identificadorDeRastreio(campo: string) {
  return z
    .string()
    .trim()
    .superRefine((valor, ctx) => {
      if (valor.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_small,
          minimum: 1,
          type: "string",
          inclusive: true,
          message: `${campo} is required and must be a non-empty string`,
        });
        return;
      }
      if (valor.length > MAX_ID_LENGTH) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_big,
          maximum: MAX_ID_LENGTH,
          type: "string",
          inclusive: true,
          message: `${campo} must be at most ${MAX_ID_LENGTH} characters`,
        });
        return;
      }
      if (!ID_FORMAT.test(valor)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${campo} has invalid format`,
        });
      }
    });
}

/**
 * SEM `z.preprocess` aparando `action`, ao contrario de `webhook-status`: aqui
 * o handler compara o valor CRU (`index.ts:144` e o `switch` da linha 168), sem
 * passar por `requireEnum`. Medido em 2026-12-27 contra o handler:
 * `{"action":" test "}` ja era recusado hoje (caia no `default:` -> 400), entao
 * aparar o discriminador faria o schema ACEITAR um corpo que a funcao nunca
 * aceitou.
 */
export const v1 = z.discriminatedUnion("action", [
  /**
   * Ping de diagnostico (`src/hooks/security/useIntegrationValidation.tsx:52`
   * manda so `{action:"test"}`): nao le id nenhum.
   */
  z.object({ action: z.literal("test") }).passthrough(),
  z
    .object({
      action: z.literal("getOrderDetails"),
      orderId: identificadorDeRastreio("orderId"),
    })
    .passthrough(),
  z
    .object({
      action: z.literal("getDriverLocation"),
      orderId: identificadorDeRastreio("orderId"),
      driverId: identificadorDeRastreio("driverId"),
    })
    .passthrough(),
]);

export type Input = z.infer<typeof v1>;
