/**
 * Contrato v1 do `rodonaves-webhook` (etapa 041).
 *
 * Congela o body que o handler consome hoje (`index.ts:79-81`): precisa de
 * `nf_numero` OU `codigo_rastreamento`, mais `status_code`. O resto e opcional
 * porque cada tipo de ocorrencia manda um subconjunto diferente.
 *
 * Os nomes das chaves seguem o que a integracao ja usa, e os tipos vem do
 * OpenAPI da Rodonaves (`docs/rodonaves_tracking_openapi_v1.27.3.json`,
 * `TrackingEventResponse`): `eventCode`/`procedaCode` sao TEXTO la, nao numero —
 * por isso viram string aqui. `date`/`occurrenceDate`/`newDateSchedule` sao
 * `date-time`, entao `data_evento` aceita ISO-8601 (ou epoch, que e o que o
 * gateway as vezes manda).
 *
 * `status_code` fica string de proposito: `statusDoWebhook` o consome como
 * chave de tabela, e converter para numero mudaria a chave de eventos que ja
 * estao gravados em `webhook_events_processed`.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const BODY_MAX_BYTES = 64 * 1024;

const codigo = z.string().min(1).max(64);
const quando = z.union([z.string().max(40), z.number()]).optional();

export const v1 = z
  .object({
    /** Numero da NF de remessa; alternativa a `codigo_rastreamento`. */
    nf_numero: z.string().min(1).max(32).optional(),
    /** Codigo de rastreio da Rodonaves (protocolo/CT-e). */
    codigo_rastreamento: z.string().min(1).max(64).optional(),
    /** Chave da nota fiscal (44 digitos), quando o cliente manda. */
    chave_nfe: z.string().min(1).max(64).optional(),

    /** Codigo do evento; obrigatorio porque e a chave da traducao de status. */
    status_code: z.string().min(1).max(16),
    status_descricao: z.string().max(500).optional(),
    data_evento: quando,

    /** `TrackingEventResponse.eventCode` / `.procedaCode`: texto no OpenAPI. */
    event_code: codigo.optional(),
    step_code: codigo.optional(),
    proceda_code: codigo.optional(),
    historic_id: z.number().int().nonnegative().optional(),
    occurred_at: quando,
    new_date_schedule: quando,

    /** Quem recebeu — vai para `entregas.recebedor`. */
    recebedor: z.string().max(160).optional(),

    /** Identificador forte do evento; sem ele a chave e derivada dos campos. */
    event_id: z.string().min(1).max(128).optional(),
  })
  .passthrough()
  .superRefine((corpo, ctx) => {
    if (!corpo.nf_numero && !corpo.codigo_rastreamento) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["nf_numero"],
        message: "informe nf_numero ou codigo_rastreamento",
      });
    }
    if (JSON.stringify(corpo).length > BODY_MAX_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [],
        message: `body passa de ${BODY_MAX_BYTES} bytes`,
      });
    }
  });

export type Input = z.infer<typeof v1>;