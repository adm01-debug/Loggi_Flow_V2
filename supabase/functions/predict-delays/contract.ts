/**
 * Contrato v1 do `predict-delays`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceitava em `interpretarCorpo`
 * (removido junto com esta ligacao, porque ficou inalcancavel): `{}`, corpo
 * ausente, corpo que nao e JSON valido, ou `{ "force": boolean }`. Nada aqui
 * aperta o contrato — so muda o FORMATO da recusa, que sai do 422 proprio
 * desta funcao para o envelope unico de `_shared/contracts` (422
 * `VALIDATION_FAILED` com `fields[].path`).
 *
 * Medido no handler antigo (`index.ts:20-43`, exercitado em `contract.test.ts`):
 *   - `null` e `undefined` valem e nao forcam — o hook chama sem corpo
 *     (`src/hooks/useDelayPrediction.tsx:93`) e `req.json().catch(() => null)`
 *     transforma corpo vazio ou JSON quebrado em `null`. Por isso o `preprocess`
 *     troca ausencia por `{}` em vez de recusar: recusar passaria a derrubar a
 *     chamada que o painel ja faz;
 *   - array, texto e numero no lugar do objeto eram recusados
 *     (`typeof !== "object" || Array.isArray`) e seguem recusados;
 *   - `force` fora de booleano era recusado, `null` incluso
 *     (`typeof bruto !== "boolean"`): dai `.optional()` e NAO `.nullish()`
 *     aqui — quem manda `force: null` ja recebia 422;
 *   - chave desconhecida era recusada ("campo desconhecido: X"): este contrato
 *     e um dos poucos que recusa campo extra, e de proposito. `force` decide
 *     pular o cache de 6 h e pagar uma chamada de IA; um `forca`/`Force`
 *     digitado errado ficaria em silencio e o painel acharia que forcou.
 *
 * SEM teto de tamanho e sem teto de itens: o handler le `req.json()` cru, sem
 * limite de corpo, e nao ha de onde herdar um.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corpoDoPainel = z
  // `.passthrough()` + `superRefine`, e nao `.strict()`: medido com zod 3.22.4,
  // `.strict()` reporta a chave extra em `path: []` ("(raiz)"), e o envelope
  // precisa citar O CAMPO, que e a unica informacao util para quem digitou o
  // nome errado. Aqui o issue sai com `path: [chave]`.
  .object({ force: z.boolean().optional() })
  .passthrough()
  .superRefine((corpo, ctx) => {
    for (const chave of Object.keys(corpo)) {
      if (chave === "force") continue;
      ctx.addIssue({
        code: z.ZodIssueCode.unrecognized_keys,
        keys: [chave],
        path: [chave],
        message: `campo desconhecido: ${chave}`,
      });
      // `return` apos o primeiro: dois objetos em `fields[]` para o mesmo corpo
      // fariam a tela pedir a correcao de um campo por vez de qualquer jeito, e
      // a mensagem do envelope so cita o primeiro.
      return;
    }
  });

/**
 * Corpo ausente vale como `{}`. Fora disso o valor vai cru para o objeto, para
 * que array/texto/numero saiam com o `invalid_type` da raiz, como antes.
 */
export const v1 = z.preprocess(
  (valor) => (valor === null || valor === undefined ? {} : valor),
  corpoDoPainel,
);

export type Input = z.infer<typeof corpoDoPainel>;
