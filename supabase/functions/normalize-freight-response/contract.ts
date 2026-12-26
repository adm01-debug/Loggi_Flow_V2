/**
 * Contrato v1 do `normalize-freight-response`.
 *
 * Congela o shape que o handler JA consome hoje — nada alem disso. Medido em
 * `index.ts`: so `text` era exigido (`requireString(body, "text", { minLength:
 * 1, maxLength: 20000 })`); `transportadora_id` so era conferido quando vinha
 * diferente de `undefined`/`null` (cadastro novo ainda nao tem transportadora
 * salva) e `cotacao_id` nunca passou por validacao nenhuma.
 *
 * Por isso `cotacao_id` NAO aparece abaixo: o `.passthrough()` o deixa chegar
 * ao handler como chegava antes. Medido nos dois handlers com o mesmo corpo:
 * `cotacao_id` como "", 123, false ou texto de 65 caracteres devolvia 200 (a
 * extracao saia e `index.ts:170` so pulava o update, que so roda quando o id e
 * truthy). Declarar tipo ou teto aqui transformaria esses corpos em 422.
 *
 * O objeto e `.passthrough()` porque o handler le apenas `text`,
 * `transportadora_id` e `cotacao_id` e ignora o resto: chave extra era aceita
 * em silencio antes do schema ser ligado e recusa-la agora quebraria quem ja
 * chama assim.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { UUID_V4 } from "../_shared/uuid.ts";

export const v1 = z
  .object({
    /**
     * Texto cru da resposta da transportadora (e-mail, WhatsApp, colagem). O
     * teto de 20000 vem do `requireString` antigo, que media o texto APARADO
     * (`_shared/validate.ts:27-39`): `.trim()` do zod transforma antes de medir
     * e restaura essa paridade — medido, `" " + "a".repeat(20000) + " "` volta
     * a passar. O mesmo `.trim()` ja recusa `"   "` no `.min(1)`, que e o que o
     * `val.trim().length === 0` do validador antigo fazia.
     */
    text: z.string().trim().min(1).max(20000),
    /**
     * Etapa 059: tem que ser uuid de verdade, nao qualquer texto de 36
     * caracteres — o valor vai direto em `.eq("id", ...)` sobre
     * `transportadoras.id` (uuid). `.nullish()` porque cadastro novo manda
     * ausencia ou `null` e isso sempre foi aceito.
     */
    // `.trim()` porque o `requireString` que recusava antes aparava o valor
    // antes de testar o formato: uuid com espaco nas pontas era aceito e
    // virava 422 sem ele (medido). O `max` saiu: o proprio regex de uuid ja
    // fecha o tamanho.
    transportadora_id: z
      .string()
      .trim()
      .regex(UUID_V4, "transportadora_id precisa ser um uuid")
      .nullish(),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
