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

/**
 * Afrouxado ao ligar o schema ao handler (esta etapa): `event_code`,
 * `step_code` e `proceda_code` voltam a aceitar NUMERO alem de texto. O handler
 * nunca le esses campos de dentro do corpo v1 (ele olha `payload.event_code`, da
 * raiz do envelope v2), entao ate aqui um gateway que serializa `EventCode` como
 * numero tinha o evento processado; recusar o evento inteiro por causa de um
 * campo acessorio seria perder trafego legitimo. O OpenAPI continua dizendo
 * texto — por isso o texto segue aceito e o contrato externo nao foi apertado.
 */
const codigo = z.union([z.string().min(1).max(64), z.number()]);
/**
 * `.nullish()`, nao `.optional()`: o gateway da Rodonaves serializa ausencia
 * como `null` (`data_evento: null`), e ate ligarmos o schema isso era aceito
 * — o handler caia no fallback `new Date()`. Recusar o evento inteiro por um
 * campo de data nulo seria perder ocorrencia legitima.
 */
const quando = z.union([z.string().max(40), z.number()]).nullish();

/**
 * Paridade com o `requireString` que fazia a recusa ate aqui: ele usava
 * `val.trim().length === 0`, enquanto `min(1)` do Zod aceita "  ". Sem isto,
 * `codigo_rastreamento: "  "` passaria a virar `.eq("codigo_rastreamento", "  ")`
 * no handler — a regressao que o comentario de `index.ts` registrava.
 */
const soEspacos = (valor: string) => valor.trim().length > 0;
const RECUSA_SO_ESPACOS = { message: "nao pode ser so espaco em branco" };

export const v1 = z
  .object({
    /** Numero da NF de remessa; alternativa a `codigo_rastreamento`. */
    nf_numero: z
      .string()
      .min(1)
      .max(32)
      .refine(soEspacos, RECUSA_SO_ESPACOS)
      .optional(),
    /** Codigo de rastreio da Rodonaves (protocolo/CT-e). */
    codigo_rastreamento: z
      .string()
      .min(1)
      .max(64)
      .refine(soEspacos, RECUSA_SO_ESPACOS)
      .optional(),
    /** Chave da nota fiscal (44 digitos), quando o cliente manda. */
    chave_nfe: z.string().min(1).max(64).nullish(),

    /** Codigo do evento; obrigatorio porque e a chave da traducao de status. */
    status_code: z.string().min(1).max(16).refine(soEspacos, RECUSA_SO_ESPACOS),
    status_descricao: z.string().max(500).nullish(),
    data_evento: quando,

    /** `TrackingEventResponse.eventCode` / `.procedaCode`: texto no OpenAPI. */
    event_code: codigo.nullish(),
    step_code: codigo.nullish(),
    proceda_code: codigo.nullish(),
    /** Tambem afrouxado: gateway que serializa o id como texto era recusado. */
    historic_id: z
      .union([z.number().int().nonnegative(), z.string().min(1).max(32)])
      .nullish(),
    occurred_at: quando,
    new_date_schedule: quando,

    /** Quem recebeu — vai para `entregas.recebedor`. */
    recebedor: z.string().max(160).nullish(),

    /** Identificador forte do evento; sem ele a chave e derivada dos campos. */
    event_id: z.string().min(1).max(128).nullish(),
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
