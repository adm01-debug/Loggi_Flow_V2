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
/**
 * Paridade com o `requireString` que fazia a recusa ate o schema ser ligado ao
 * handler: ele usava `val.trim().length === 0`, enquanto `min(n)` do Zod aceita
 * "   ". Sem isto um campo so com espaco passava a seguir para o handler.
 */
const soEspacos = (valor: string) => valor.trim().length > 0;
const RECUSA_SO_ESPACOS = { message: "nao pode ser so espaco em branco" };

/**
 * Campos acessorios sao `.nullish()`, nao `.optional()`: transportadora que
 * serializa ausencia como `null` tinha o evento processado antes de o schema
 * ser ligado ao handler, e recusa-lo agora seria perder evento legitimo. Os
 * obrigatorios (`carrier_id`, `event_type`) seguem estritos.
 */

export const v1 = z
  .object({
    carrier_id: z.string().min(2).max(64).refine(soEspacos, RECUSA_SO_ESPACOS),
    event_type: z.string().min(3).max(64).refine(soEspacos, RECUSA_SO_ESPACOS),
    event_id: z.string().min(1).max(128).nullish(),
    id: z.string().min(1).max(128).nullish(),
    tracking_code: z.string().min(1).max(64).nullish(),
    codigo_rastreamento: z.string().min(1).max(64).nullish(),
    numero_entrega: z.string().min(1).max(64).nullish(),
    delivery_code: z.string().min(1).max(64).nullish(),
    timestamp: z.union([z.string().max(40), z.number()]).nullish(),
    occurred_at: z.string().max(40).nullish(),
    payload: z
      .record(z.unknown())
      .refine(
        (p) => JSON.stringify(p).length <= PAYLOAD_MAX_BYTES,
        `payload passa de ${PAYLOAD_MAX_BYTES} bytes`,
      )
      .nullish(),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
