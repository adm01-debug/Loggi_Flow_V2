/**
 * Contrato v1 do `frete-final-apurar`.
 *
 * Congela EXATAMENTE o corpo que o handler JA aceita hoje. A recusa de verdade
 * era de `decidirApuracao` (`_shared/freteFinal.ts`), e cada regra aqui foi
 * copiada de la, medida linha a linha:
 *
 *   - `entrega_id` (`freteFinal.ts:44-47`): texto que casa com o regex de UUID,
 *     SEM aparar. O handler testa o regex no valor CRU, entao `" <uuid> "` ja
 *     era recusado hoje — um `.trim()` aqui passaria a ACEITAR o que era
 *     recusado, e o contrato so pode mudar a FORMA da recusa.
 *   - `frete_real` (`freteFinal.ts:31-35,49-50`): numero finito entre 0 e
 *     1.000.000. Nao ha coercao nenhuma no handler (`typeof valor !== "number"`
 *     recusa de cara), entao `"10.5"` continua recusado e nada de `z.coerce`.
 *   - `frete_estimado` (`freteFinal.ts:59-65`): opcional de verdade —
 *     `undefined` E `null` seguem adiante e deixam a RPC manter o valor gravado
 *     (`coalesce(p_frete_estimado, frete_estimado)`), por isso `.nullish()` e
 *     nao `.optional()`.
 *
 * `.passthrough()`: `decidirApuracao` le so esses tres campos e ignora o resto
 * do corpo, logo chave extra nao pode derrubar a requisicao — recusa-la agora
 * quebraria quem ja manda campo a mais.
 *
 * O arredondamento (`Math.round(valor * 100) / 100`) fica FORA do schema: ele
 * nao decide recusa nenhuma, e quem monta os argumentos da RPC continua sendo
 * `decidirApuracao`.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Mesmo regex de `_shared/freteFinal.ts:23-24` (versao 1-f, variante 8-b).
 * Nao e `z.string().uuid()`: o `uuid()` do Zod aceita o UUID nulo
 * (`00000000-0000-0000-0000-000000000000`), que este regex recusa — medido em
 * 2026-12-27. Copiar o regex mantem o conjunto recusado igual ao de hoje.
 */
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-9a-f][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Teto de sanidade do frete. O valor e o mesmo `TETO` de
 * `_shared/freteFinal.ts:29`, que NAO e exportado; esta etapa so pode mexer na
 * pasta da propria funcao, entao a unica fonte alcancavel daqui e esta. Ao
 * unificar, exporte de `_shared/freteFinal.ts` e importe aqui.
 */
export const TETO_FRETE = 1_000_000;

/**
 * Valor em reais, com UM erro por campo: `superRefine` com `return` apos o
 * primeiro problema. Encadear `.finite().min(0).max()` nao aborta — medido em
 * 2026-12-27, `-Infinity` rendia DOIS objetos em `fields[]` com o mesmo `path`
 * (`not_finite` e `too_small`), e o front monta a mensagem por campo.
 *
 * `z.number()` ja recusa NaN como `invalid_type` (um erro so), que e o mesmo
 * conjunto do `Number.isFinite` do handler.
 */
const reais = (campo: string) =>
  z.number().superRefine((valor, ctx) => {
    if (!Number.isFinite(valor)) {
      ctx.addIssue({
        code: z.ZodIssueCode.not_finite,
        message: `${campo} precisa ser um numero finito`,
      });
      return;
    }
    if (valor < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_small,
        minimum: 0,
        type: "number",
        inclusive: true,
        message: `${campo} nao pode ser negativo`,
      });
      return;
    }
    if (valor > TETO_FRETE) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_big,
        maximum: TETO_FRETE,
        type: "number",
        inclusive: true,
        message: `${campo} nao pode passar de ${TETO_FRETE}`,
      });
      return;
    }
  });

export const v1 = z
  .object({
    entrega_id: z
      .string()
      .regex(UUID, "entrega_id precisa ser um UUID de entrega"),
    frete_real: reais("frete_real"),
    frete_estimado: reais("frete_estimado").nullish(),
  })
  .passthrough();

export type EntradaV1 = z.infer<typeof v1>;
