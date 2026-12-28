/**
 * Schema do envelope v2 dos webhooks de parceiro.
 *
 * Os quatro webhooks de parceiro anunciam `v2` no registro
 * (`registry.ts:39-48`, `versoes: ["v2","v1"]`), mas validavam todo corpo contra
 * o schema `v1` DO PARCEIRO antes de resolver a versao: um envelope v2 legitimo
 * voltava 422 `VALIDATION_FAILED` nos quatro (medido em 2026-12-27 —
 * `carrier_id`, `eventType`, `status_code` e `event` "ausentes", porque em v2
 * esses campos moram dentro de `payload`). Ou seja, v2 era anunciado ao parceiro
 * e recusado na pratica: ninguem conseguia migrar.
 *
 * O schema v1 nao se aplica a um corpo que ja chega no envelope, entao o que
 * falta validar nesse caso e o ENVELOPE. Este arquivo e esse schema, e e
 * compartilhado porque os quatro parceiros usam o mesmo envelope — o que varia
 * entre eles e so o conteudo de `payload`, que cada handler ja le por nome.
 *
 * Mais estrito que o adaptador de proposito: `paraV2` (`webhookV2.ts:187-190`)
 * tolera `occurred_at` ilegivel e `event_type` ausente porque em v1 eles vem do
 * corpo cru de um terceiro e recusar perderia o evento inteiro por um campo
 * acessorio. Em v2 os dois sao do envelope que nos definimos
 * (`webhookV2.ts:3-6`): aqui a falta deles e erro do parceiro, e 422 com o campo
 * apontado e melhor que um `occurred_at` inventado na hora da chegada.
 *
 * CONSEQUENCIA A CONHECER: os quatro `contract.ts` v1 sao `.passthrough()`,
 * entao um corpo em FORMA v1 que mande a chave `version: "v2"` era aceito e
 * passa a receber 422 apontando os campos do envelope. Nenhum dos quatro
 * declara `version`, mas isso nao prova que parceiro nenhum a manda: medido em
 * 2026-12-27 no banco oficial, `webhook_events_processed` esta vazia e
 * `contract_test_logs` tem 3 linhas (so nexus, nenhuma com `version`) — base
 * vazia demais para concluir. Corpo que se declara v2 e tratado como v2; se um
 * parceiro mandar a chave sem o envelope, o 422 diz qual campo falta.
 *
 * O teto de 64 KB repete o que cada `contract.ts` v1 ja aplica (carrier em
 * `payload`, rodonaves e nexus no corpo todo): sem ele o caminho v2 ficaria sem
 * limite de tamanho, e o corpo inteiro vai para log e para a tabela de falhas.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const BODY_MAX_BYTES = 64 * 1024;

/** Paridade com os schemas v1: `min(1)` do Zod aceita "   ". */
const soEspacos = (valor: string) => valor.trim().length > 0;
const RECUSA_SO_ESPACOS = { message: "nao pode ser so espaco em branco" };

export const envelopeV2 = z
  .object({
    version: z.literal("v2"),
    /** ISO-8601 com fuso: sem fuso nao da para ordenar o barramento. */
    occurred_at: z
      .string()
      .datetime({ offset: true, message: "Data/hora ISO-8601 com fuso" }),
    /** Id forte do evento; `null` e a ausencia que `paraV2` ja devolve. */
    event_id: z.string().min(1).max(128).nullish(),
    event_type: z
      .string()
      .min(1)
      .max(128)
      .refine(soEspacos, RECUSA_SO_ESPACOS),
    /** Campos de negocio do parceiro; o formato e dele, nao do envelope. */
    payload: z.record(z.unknown()),
  })
  .passthrough()
  .superRefine((corpo, ctx) => {
    if (JSON.stringify(corpo).length > BODY_MAX_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [],
        message: `body passa de ${BODY_MAX_BYTES} bytes`,
      });
    }
  });

export type EnvelopeV2Input = z.infer<typeof envelopeV2>;
