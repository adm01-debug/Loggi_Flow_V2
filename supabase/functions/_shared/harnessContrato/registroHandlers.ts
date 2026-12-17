/**
 * Registro dos handlers exportados (etapa 088). O import e estatico de
 * proposito: um arquivo novo sem entrada aqui aparece na varredura de
 * cobertura do teste, e o `deno check` acusa o que nao compila.
 */
import type { Handler } from "./invoke.ts";

import { handler as carrierWebhookReceiver } from "../../carrier-webhook-receiver/index.ts";
import { handler as lalamoveApi } from "../../lalamove-api/index.ts";
import { handler as melhorEnvioApi } from "../../melhor-envio-api/index.ts";
import { handler as rodonavesApi } from "../../rodonaves-api/index.ts";
import { handler as externalDbBridge } from "../../external-db-bridge/index.ts";
import { handler as freightQuoteForGifts } from "../../freight-quote-for-gifts/index.ts";
import { handler as newDeviceAlert } from "../../new-device-alert/index.ts";

/** Handlers que nao falam CORS porque so recebem cron/webhook de servidor. */
export interface EntradaDoRegistro {
  nome: string;
  handler: Handler;
  /** Usa `corsResponse` no `OPTIONS`? */
  temPreflight: boolean;
  /** Le corpo JSON em `POST`? Funcoes de health nao leem. */
  temCorpo: boolean;
}

export const HANDLERS: EntradaDoRegistro[] = [
  { nome: "carrier-webhook-receiver", handler: carrierWebhookReceiver, temPreflight: true, temCorpo: true },
  { nome: "lalamove-api", handler: lalamoveApi, temPreflight: true, temCorpo: true },
  { nome: "melhor-envio-api", handler: melhorEnvioApi, temPreflight: true, temCorpo: true },
  { nome: "rodonaves-api", handler: rodonavesApi, temPreflight: true, temCorpo: true },
  { nome: "external-db-bridge", handler: externalDbBridge, temPreflight: true, temCorpo: true },
  { nome: "freight-quote-for-gifts", handler: freightQuoteForGifts, temPreflight: true, temCorpo: true },
  { nome: "new-device-alert", handler: newDeviceAlert, temPreflight: false, temCorpo: true },
];
