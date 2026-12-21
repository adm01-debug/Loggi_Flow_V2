/**
 * Contrato v1 do `ingest-biosync` (etapa 046).
 *
 * Congela o que `parseBioSyncInput` (`parse.ts`) ja exige — `driver_id`,
 * `vehicle_id` e `heart_rate` — e acrescenta o envelope de telemetria que a
 * ficha da etapa descreve: `device_id` e `captured_at` opcionais (o dispositivo
 * pode nao mandar), `metrics[]` com as leituras cruas.
 *
 * A regra fina fica em `parse.ts` de proposito: la o `heart_rate` entra como
 * numero entre 20 e 300 (achado B-04 — texto decidia o alerta de emergencia).
 * Aqui so se valida o envelope, com o mesmo numero para nao divergir.
 *
 * `fatigue_index` aceita os tres niveis que o handler usa; qualquer outro valor
 * cai no default `LOW` em `parse.ts`, entao o contrato nao o rejeita.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const BODY_MAX_BYTES = 64 * 1024;

const identificador = z.string().min(1).max(64);

const metrica = z
  .object({
    name: z.string().min(1).max(64),
    value: z.number().finite(),
    unit: z.string().max(16).optional(),
    captured_at: z.string().max(40).optional(),
  })
  .strict();

const fatigue = z.enum(["LOW", "MEDIUM", "HIGH"]);

export const v1 = z
  .object({
    driver_id: identificador,
    vehicle_id: identificador,
    /** Faixa fisiologica de `parse.ts` (B-04): bpm fora dela nao e leitura. */
    heart_rate: z.number().min(20).max(300),
    fatigue_index: fatigue.optional(),

    /** Envelope de telemetria do dispositivo. */
    device_id: identificador.optional(),
    captured_at: z.string().max(40).optional(),
    metrics: z.array(metrica).max(100).optional(),

    /** Horario do evento: a dedupe usa o primeiro que existir (etapa 199). */
    event_time: z.string().max(40).optional(),
    timestamp: z.string().max(40).optional(),
  })
  .strict();

export type BioSyncV1 = z.infer<typeof v1>;

/** Payload maior que o limite e recusado antes de qualquer parse. */
export function excedeTamanho(corpo: string): boolean {
  return new TextEncoder().encode(corpo).length > BODY_MAX_BYTES;
}