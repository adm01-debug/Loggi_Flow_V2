/**
 * Contrato v1 do `ai-logistics-assistant`.
 *
 * Congela o corpo que o handler JA aceita hoje, medido linha a linha em
 * `parse.ts` (`parseAssistantRequest`) e em `_shared/validate.ts`. Nada aqui
 * aperta o contrato — so muda o FORMATO da recusa, que passa a ser o envelope
 * unico 422 `VALIDATION_FAILED` com `fields[].path`.
 *
 * O que foi medido e precisou de cuidado:
 *
 * 1. **Alias `prompt`.** `parse.ts:81` resolve `input.message ?? input.prompt`,
 *    e `??` so cai no alias quando `message` e `null` ou ausente. Entao
 *    `{"prompt":"oi"}` e `{"message":null,"prompt":"oi"}` SAO aceitos hoje. Como
 *    o handler nem OLHA para `prompt` quando `message` veio preenchido, tipar o
 *    alias no objeto apertaria o contrato: medido em 2026-12-27,
 *    `{"message":"oi","prompt":123}` era aceito e um `z.string()` em `prompt` o
 *    recusava com 422. Por isso `prompt` entra como `z.unknown()` e o tipo dele
 *    so e conferido no `superRefine`, no unico caso em que o handler o le. A
 *    obrigatoriedade mora no mesmo `superRefine`, que mede o valor ja resolvido
 *    e reporta em `message` — o mesmo `field` que a funcao devolvia.
 * 2. **Teto medido no texto aparado.** `requireString` (`validate.ts:27,37`) faz
 *    `val.trim()` ANTES de comparar com `maxLength`: uma pergunta de 4000 com
 *    espaco sobrando era aceita. `.trim()` do Zod transforma antes de medir,
 *    entao o teto cai sobre o mesmo texto de antes — e "   " ja e recusado pelo
 *    mesmo caminho, sem um segundo `refine` so para espaco.
 * 3. **Enum com espaco em volta era aceito.** `requireEnum` (`validate.ts:94`)
 *    passa por `requireString`, que devolve o valor APARADO, e so entao confere
 *    a lista: `{"role":" user "}` entrava como "user". Por isso
 *    `z.string().trim().pipe(z.enum(...))`, nao `z.enum(...)` seco.
 * 4. **Opcional que chega `null`.** `stream` (`parse.ts:89-96`) e
 *    `conversationHistory` (`parse.ts:40`) tratam `null` como ausente. Logo
 *    `.nullish()`, nao `.optional()`: quem serializa ausencia como `null` tinha
 *    a pergunta respondida antes do schema.
 * 5. **Um erro por campo.** `content` usa `.trim().min(1).max(N)` de proposito:
 *    texto vazio dispara so o `min` (0 nao estoura o teto) e texto longo dispara
 *    so o `max`, entao nunca saem dois objetos com o mesmo `path`. Em `message`,
 *    onde a checagem e manual por causa do alias, o `superRefine` da `return`
 *    depois do primeiro problema.
 * 6. **`.passthrough()`, sem `.strict()`.** O handler le so `message`/`prompt`,
 *    `conversationHistory` e `stream` (`index.ts:91`); chave extra e ignorada e
 *    recusa-la agora quebraria quem ja manda campo a mais. Por isso o item do
 *    historico tambem e `passthrough`: `parse.ts:56-61` le so `role` e
 *    `content` do item.
 *
 * Diferencas de FORMATO conhecidas (o conjunto recusado e o mesmo):
 *   - corpo que nem e objeto (`"oi"`, `["oi"]`, `null`): `asObject`
 *     (`parse.ts:32`) o virava `{}` e a recusa saia em `message`; aqui sai em
 *     `(raiz)`. Recusado nos dois casos.
 *   - item do historico que nem e objeto: antes `conversationHistory[0].role`,
 *     agora `conversationHistory.0`. O separador tambem muda de `[0].` para
 *     `.0.`, porque `validarCom` junta o `path` do Zod com ponto.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// Os tetos continuam vindo de `parse.ts`, que e quem os aplica em producao e
// quem `tests/contracts/ai-logistics-assistant-texto.spec.ts` le: reescrever os
// numeros aqui criaria duas verdades sobre o mesmo limite.
import {
  HISTORY_ROLES,
  MAX_HISTORY_ITEM_LENGTH,
  MAX_HISTORY_ITEMS,
  MAX_MESSAGE_LENGTH,
} from "./parse.ts";

/** Texto que a UI ja mostra quando a pergunta nao veio (`parse.ts:83`). */
const SEM_MENSAGEM = "Por favor, envie uma mensagem.";

const itemDoHistorico = z
  .object({
    role: z.string().trim().pipe(z.enum(HISTORY_ROLES)),
    content: z.string().trim().min(1).max(MAX_HISTORY_ITEM_LENGTH),
  })
  .passthrough();

export const v1 = z
  .object({
    message: z.string().trim().nullish(),
    /**
     * Alias aceito pelo app antigo. Fica sem tipo de proposito: o handler so o
     * le quando `message` e null/ausente (`parse.ts:81`), entao o tipo e
     * conferido no `superRefine` apenas nesse caso.
     */
    prompt: z.unknown(),
    conversationHistory: z
      .array(itemDoHistorico)
      .max(MAX_HISTORY_ITEMS)
      .nullish(),
    stream: z.boolean().nullish(),
  })
  .passthrough()
  .superRefine((corpo, ctx) => {
    // Mesma resolucao de `parse.ts:81-87`: o alias so e lido quando `message` e
    // null/ausente, e o texto do alias chega APARADO a `requireString` (o `.trim()`
    // do Zod cuida de `message`; aqui o do alias e manual porque `prompt` e
    // `unknown`). `typeof !== "string"` cobre tanto o alias com tipo trocado
    // quanto a ausencia dos dois campos, com o mesmo `field` de antes: `message`.
    const usaAlias = corpo.message === undefined || corpo.message === null;
    const pergunta = usaAlias
      ? typeof corpo.prompt === "string"
        ? corpo.prompt.trim()
        : corpo.prompt
      : corpo.message;
    if (typeof pergunta !== "string" || pergunta.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["message"],
        message: SEM_MENSAGEM,
      });
      return;
    }
    if (pergunta.length > MAX_MESSAGE_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_big,
        path: ["message"],
        maximum: MAX_MESSAGE_LENGTH,
        type: "string",
        inclusive: true,
        message: `message must be at most ${MAX_MESSAGE_LENGTH} characters`,
      });
    }
  });

export type Input = z.infer<typeof v1>;
