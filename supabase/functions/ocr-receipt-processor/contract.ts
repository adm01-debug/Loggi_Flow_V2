/**
 * Contrato v1 do `ocr-receipt-processor`.
 *
 * Congela o corpo que o handler JA aceita hoje, e nada alem. Quem recusava ate
 * aqui era `parseReceiptRequest` (`parse.ts:47-53` -> `requireString`), e a
 * recusa saia como 400 `{"error":"Invalid Contract","details":[...]}` — um
 * envelope proprio desta funcao, com o motivo em texto livre dentro de um array
 * de strings e sem nome de campo estruturado. O conjunto recusado nao muda:
 * muda so o envelope, que passa a ser o unico de `_shared/contracts` (422
 * `VALIDATION_FAILED` com `fields[].path` apontando o campo).
 *
 * Medido no handler em 2026-12-27: o corpo e lido em exatamente dois lugares
 * (`storage_path` e `delivery_id`, via `parseReceiptRequest`). Nenhuma outra
 * chave e consultada, por isso `.passthrough()` e nao `.strict()`: chave extra
 * nunca derrubou a requisicao e nao pode passar a derrubar.
 *
 * O teto e os dois formatos ficam so em `parse.ts`, que ja os exportava e segue
 * sendo a unica fonte — nenhuma constante duplicada aqui. `parse.ts` tambem
 * continua no caminho depois da validacao, porque e ele quem entrega os valores
 * ja aparados (`storagePath`/`deliveryId`) que o `download` e os filtros usam.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import {
  DELIVERY_ID_PATTERN,
  MAX_STORAGE_PATH_LENGTH,
  STORAGE_PATH_PATTERN,
} from "./parse.ts";

/**
 * `.trim()` do Zod transforma ANTES de medir, que e como `requireString` media:
 * ele compara `val.trim()` com o teto e roda o regex sobre o texto aparado
 * (`_shared/validate.ts:28,34,41,47`) e devolve o aparado (linha 50). Medido em
 * 2026-12-27: `parseStoragePath({storage_path: " entregas/x.pdf "})` devolve
 * `"entregas/x.pdf"` — caminho com espaco em volta era ACEITO, e um
 * `z.string()` sem `.trim()` o recusaria pelo regex. Aparar tambem ja recusa
 * `"   "` sozinho, por isso nao ha `.refine` extra para "so espaco".
 *
 * `superRefine` com `return` apos o primeiro problema, e nao
 * `.min(1).max(N).regex(...)` encadeados: com zod 3.22.4 a cadeia roda todos os
 * checks e `{"storage_path":""}` sairia com DOIS objetos em `fields`, ambos com
 * o mesmo `path`. Quem monta a mensagem do formulario por campo recebia duas.
 *
 * A ordem (vazio -> teto -> formato) e as mensagens sao as de `requireString`,
 * de proposito: o teto de 300 e alcancavel apesar de o regex aceitar no maximo
 * 210 caracteres, porque `requireString` mede o tamanho ANTES do formato —
 * medido com `entregas/` + 300 `a` + `.pdf`, que responde "must be at most 300
 * characters" e nao "has invalid format"
 * (`tests/contracts/ocr-receipt-entrada.spec.ts:77-84`). Trocar a ordem mudaria
 * a mensagem de um corpo que ja era recusado.
 */
const caminhoDoComprovante = z
  .string()
  .trim()
  .superRefine((valor, ctx) => {
    if (valor.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_small,
        minimum: 1,
        type: "string",
        inclusive: true,
        message: "storage_path is required and must be a non-empty string",
      });
      return;
    }
    if (valor.length > MAX_STORAGE_PATH_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_big,
        maximum: MAX_STORAGE_PATH_LENGTH,
        type: "string",
        inclusive: true,
        message: `storage_path must be at most ${MAX_STORAGE_PATH_LENGTH} characters`,
      });
      return;
    }
    if (!STORAGE_PATH_PATTERN.test(valor)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "storage_path has invalid format",
      });
    }
  });

/**
 * SEM `.max(...)`: `parse.ts:40-45` chama `requireString` para `delivery_id`
 * sem `maxLength`, logo o campo nunca teve teto proprio — o unico limite e o do
 * formato (`DELIVERY_ID_PATTERN`, 10 a 64 caracteres). Inventar um teto aqui
 * recusaria corpo que a funcao aceita.
 */
const identificadorDaEntrega = z
  .string()
  .trim()
  .superRefine((valor, ctx) => {
    if (valor.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_small,
        minimum: 1,
        type: "string",
        inclusive: true,
        message: "delivery_id is required and must be a non-empty string",
      });
      return;
    }
    if (!DELIVERY_ID_PATTERN.test(valor)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "delivery_id has invalid format",
      });
    }
  });

export const v1 = z
  .object({
    // Ordem das chaves igual a de `parseReceiptRequest` (`parse.ts:49-52`):
    // com os dois campos errados, o `fields[0]` do envelope segue sendo
    // `storage_path`, que e o que a tela ja destacava.
    storage_path: caminhoDoComprovante,
    delivery_id: identificadorDaEntrega,
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
