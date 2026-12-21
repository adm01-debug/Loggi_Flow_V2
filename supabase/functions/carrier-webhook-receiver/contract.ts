/**
 * Contrato v1 do `carrier-webhook-receiver` (etapa 037).
 *
 * Congela o shape que o handler aceita hoje — nada alem do que ele ja consome.
 * `carrier_id` e `event_type` sao os unicos obrigatorios (o handler so exigia
 * esses dois com `minLength`); o resto e opcional porque cada transportadora
 * manda um subconjunto diferente e o evento e gravado como veio.
 *
 * `event_type` NAO e enum: o vocabulario muda por transportadora e a traducao
 * para fase canonica e feita por `paraEntregaStatus("generico", ...)`. Fechar o
 * enum aqui recusaria status legitimos que hoje entram.
 *
 * `payload` sai como passthrough limitado: as chaves sao livres, mas o objeto
 * nao passa de 64 KB, porque ele vai inteiro para o log e para a tabela de falhas.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const PAYLOAD_MAX_BYTES = 64 * 1024;

export const v1 = z.object({
  carrier_id: z.string().min(2).max(64),
  event_type: z.string().min(3).max(64),
  event_id: z.string().min(1).max(128).optional(),
  id: z.string().min(1).max(128).optional(),
  tracking_code: z.string().min(1).max(64).optional(),
  codigo_rastreamento: z.string().min(1).max(64).optional(),
  numero_entrega: z.string().min(1).max(64).optional(),
  delivery_code: z.string().min(1).max(64).optional(),
  timestamp: z.union([z.string().max(40), z.number()]).optional(),
  occurred_at: z.string().max(40).optional(),
  payload: z.record(z.unknown())
    .refine(
      (p) => JSON.stringify(p).length <= PAYLOAD_MAX_BYTES,
      `payload passa de ${PAYLOAD_MAX_BYTES} bytes`,
    )
    .optional(),
}).passthrough();

export type Input = z.infer<typeof v1>;
