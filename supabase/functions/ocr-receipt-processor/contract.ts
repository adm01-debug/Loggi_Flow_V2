/**
 * Contrato v1 do `ocr-receipt-processor` (etapa 060).
 *
 * O handler so consome dois campos (`parse.ts`): `storage_path` e `delivery_id`.
 * O plano citava `image_url`/`base64`/`coleta_id`, mas eles nunca existiram neste
 * endpoint — o arquivo chega pelo bucket `documents` (`entregas/<id>_<ts>.<ext>`),
 * nao por URL nem por base64 no corpo. Congelar o que existe de fato evita um
 * schema que descreveria uma funcao diferente da real.
 *
 * O limite de `storage_path`/`delivery_id` e o mesmo de `parse.ts`: as duas
 * camadas precisam recusar igual, senao o `validateContract` aprova um corpo que
 * `parseReceiptRequest` depois derruba.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const BODY_MAX_BYTES = 8 * 1024;

const STORAGE_PATH_PATTERN = /^entregas\/[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/;
const DELIVERY_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{9,63}$/;

export const v1 = z
  .object({
    /** Caminho no bucket `documents`; so a pasta `entregas/` e liberada. */
    storage_path: z
      .string()
      .min(1)
      .max(300)
      .regex(STORAGE_PATH_PATTERN, { message: "storage_path fora de entregas/" }),
    /** `entregas.id` em UUID; o padrao do `parse.ts` aceita o mesmo formato. */
    delivery_id: z
      .string()
      .regex(DELIVERY_ID_PATTERN, { message: "delivery_id invalido" }),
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

export type Input = z.infer<typeof v1>;
