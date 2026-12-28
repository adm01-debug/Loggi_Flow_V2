/**
 * Registro dos handlers exportados (etapa 088). O import e estatico de
 * proposito: funcao nova sem entrada aqui aparece na varredura de
 * `casosComuns.test.ts`, e um handler que suma quebra o `deno check`.
 *
 * `freight-quote-for-gifts` usa `comRequestId`; os de cron/webhook nao recebem
 * navegador, entao nao tem preflight CORS. `eventos-*` usam factory e entram
 * aqui desde a etapa 104, que exigiu `export handler` em toda funcao.
 */
import type { Handler } from "./invoke.ts";
import { handler as eventosDespachante } from "../../eventos-despachante/index.ts";
import { handler as eventosInbox } from "../../eventos-inbox/index.ts";
import { handler as accuracyMetaMonitor } from "../../accuracy-meta-monitor/index.ts";
import { handler as accuracyWeeklyDigest } from "../../accuracy-weekly-digest/index.ts";
import { handler as aiLogisticsAssistant } from "../../ai-logistics-assistant/index.ts";
import { handler as braspressSync } from "../../braspress-sync/index.ts";
import { handler as carrierGateway } from "../../carrier-gateway/index.ts";
import { handler as carrierWebhookReceiver } from "../../carrier-webhook-receiver/index.ts";
import { handler as checkPasswordBreach } from "../../check-password-breach/index.ts";
import { handler as checkRateLimit } from "../../check-rate-limit/index.ts";
import { handler as dbHealthSnapshot } from "../../db-health-snapshot/index.ts";
import { handler as dbHealthWeeklyReport } from "../../db-health-weekly-report/index.ts";
import { handler as dbRegressionMonitor } from "../../db-regression-monitor/index.ts";
import { handler as eventosAdmin } from "../../eventos-admin/index.ts";
import { handler as evolutionWhatsapp } from "../../evolution-whatsapp/index.ts";
import { handler as executeProtocol } from "../../execute-protocol/index.ts";
import { handler as externalDbBridge } from "../../external-db-bridge/index.ts";
import { handler as freightQuoteForGifts } from "../../freight-quote-for-gifts/index.ts";
import { handler as freightWebhookDispatch } from "../../freight-webhook-dispatch/index.ts";
import { handler as freteFinalApurar } from "../../frete-final-apurar/index.ts";
import { handler as geocodeAddress } from "../../geocode-address/index.ts";
import { handler as gerenciarUsuarios } from "../../gerenciar-usuarios/index.ts";
import { handler as getClientIp } from "../../get-client-ip/index.ts";
import { handler as getWeatherData } from "../../get-weather-data/index.ts";
import { handler as health } from "../../health/index.ts";
import { handler as healthCheck } from "../../health-check/index.ts";
import { handler as healthProbe } from "../../health-probe/index.ts";
import { handler as ingestBiosync } from "../../ingest-biosync/index.ts";
import { handler as lalamoveApi } from "../../lalamove-api/index.ts";
import { handler as lalamoveTracking } from "../../lalamove-tracking/index.ts";
import { handler as lalamoveWebhook } from "../../lalamove-webhook/index.ts";
import { handler as lgpdEraseUser } from "../../lgpd-erase-user/index.ts";
import { handler as logLoginAttempt } from "../../log-login-attempt/index.ts";
import { handler as logSecurityEvent } from "../../log-security-event/index.ts";
import { handler as melhorEnvioApi } from "../../melhor-envio-api/index.ts";
import { handler as newDeviceAlert } from "../../new-device-alert/index.ts";
import { handler as nexusAutoHealing } from "../../nexus-auto-healing/index.ts";
import { handler as nexusWebhookReceiver } from "../../nexus-webhook-receiver/index.ts";
import { handler as normalizeFreightResponse } from "../../normalize-freight-response/index.ts";
import { handler as notifyClientStatus } from "../../notify-client-status/index.ts";
import { handler as ocrReceiptProcessor } from "../../ocr-receipt-processor/index.ts";
import { handler as predictDelays } from "../../predict-delays/index.ts";
import { handler as predictDelaysScheduled } from "../../predict-delays-scheduled/index.ts";
import { handler as pushSend } from "../../push-send/index.ts";
import { handler as resendEmail } from "../../resend-email/index.ts";
import { handler as rodonavesApi } from "../../rodonaves-api/index.ts";
import { handler as rodonavesWebhook } from "../../rodonaves-webhook/index.ts";
import { handler as scheduledReports } from "../../scheduled-reports/index.ts";
import { handler as secureStore } from "../../secure-store/index.ts";
import { handler as sendCotacaoEmail } from "../../send-cotacao-email/index.ts";
import { handler as sendPasswordReset } from "../../send-password-reset/index.ts";
import { handler as smartCarrierSelection } from "../../smart-carrier-selection/index.ts";
import { handler as syncRiskZones } from "../../sync-risk-zones/index.ts";
import { handler as validateLogin } from "../../validate-login/index.ts";
import { handler as webhookStatus } from "../../webhook-status/index.ts";
import { handler as whatsappNotification } from "../../whatsapp-notification/index.ts";

export interface EntradaDoRegistro {
  nome: string;
  handler: Handler;
  /** Responde `OPTIONS` como preflight CORS? */
  temPreflight: boolean;
}

export const HANDLERS: EntradaDoRegistro[] = [
  {
    nome: "accuracy-meta-monitor",
    handler: accuracyMetaMonitor,
    temPreflight: true,
  },
  {
    nome: "accuracy-weekly-digest",
    handler: accuracyWeeklyDigest,
    temPreflight: true,
  },
  {
    nome: "ai-logistics-assistant",
    handler: aiLogisticsAssistant,
    temPreflight: true,
  },
  { nome: "braspress-sync", handler: braspressSync, temPreflight: true },
  { nome: "carrier-gateway", handler: carrierGateway, temPreflight: true },
  {
    nome: "carrier-webhook-receiver",
    handler: carrierWebhookReceiver,
    temPreflight: true,
  },
  {
    nome: "check-password-breach",
    handler: checkPasswordBreach,
    temPreflight: true,
  },
  { nome: "check-rate-limit", handler: checkRateLimit, temPreflight: true },
  { nome: "db-health-snapshot", handler: dbHealthSnapshot, temPreflight: true },
  {
    nome: "db-health-weekly-report",
    handler: dbHealthWeeklyReport,
    temPreflight: true,
  },
  {
    nome: "db-regression-monitor",
    handler: dbRegressionMonitor,
    temPreflight: true,
  },
  { nome: "eventos-admin", handler: eventosAdmin, temPreflight: true },
  {
    nome: "evolution-whatsapp",
    handler: evolutionWhatsapp,
    temPreflight: true,
  },
  { nome: "execute-protocol", handler: executeProtocol, temPreflight: true },
  { nome: "external-db-bridge", handler: externalDbBridge, temPreflight: true },
  {
    nome: "freight-quote-for-gifts",
    handler: freightQuoteForGifts,
    temPreflight: true,
  },
  {
    nome: "freight-webhook-dispatch",
    handler: freightWebhookDispatch,
    temPreflight: true,
  },
  { nome: "frete-final-apurar", handler: freteFinalApurar, temPreflight: true },
  { nome: "geocode-address", handler: geocodeAddress, temPreflight: true },
  {
    nome: "gerenciar-usuarios",
    handler: gerenciarUsuarios,
    temPreflight: true,
  },
  { nome: "get-client-ip", handler: getClientIp, temPreflight: true },
  { nome: "get-weather-data", handler: getWeatherData, temPreflight: true },
  { nome: "health", handler: health, temPreflight: true },
  { nome: "health-check", handler: healthCheck, temPreflight: true },
  { nome: "health-probe", handler: healthProbe, temPreflight: true },
  { nome: "ingest-biosync", handler: ingestBiosync, temPreflight: true },
  { nome: "lalamove-api", handler: lalamoveApi, temPreflight: true },
  { nome: "lalamove-tracking", handler: lalamoveTracking, temPreflight: true },
  { nome: "lalamove-webhook", handler: lalamoveWebhook, temPreflight: true },
  { nome: "lgpd-erase-user", handler: lgpdEraseUser, temPreflight: true },
  { nome: "log-login-attempt", handler: logLoginAttempt, temPreflight: true },
  { nome: "log-security-event", handler: logSecurityEvent, temPreflight: true },
  { nome: "melhor-envio-api", handler: melhorEnvioApi, temPreflight: true },
  { nome: "new-device-alert", handler: newDeviceAlert, temPreflight: true },
  { nome: "nexus-auto-healing", handler: nexusAutoHealing, temPreflight: true },
  {
    nome: "nexus-webhook-receiver",
    handler: nexusWebhookReceiver,
    temPreflight: true,
  },
  {
    nome: "normalize-freight-response",
    handler: normalizeFreightResponse,
    temPreflight: true,
  },
  {
    nome: "notify-client-status",
    handler: notifyClientStatus,
    temPreflight: true,
  },
  {
    nome: "ocr-receipt-processor",
    handler: ocrReceiptProcessor,
    temPreflight: true,
  },
  { nome: "predict-delays", handler: predictDelays, temPreflight: true },
  {
    nome: "predict-delays-scheduled",
    handler: predictDelaysScheduled,
    temPreflight: true,
  },
  { nome: "push-send", handler: pushSend, temPreflight: true },
  { nome: "resend-email", handler: resendEmail, temPreflight: true },
  { nome: "rodonaves-api", handler: rodonavesApi, temPreflight: true },
  { nome: "rodonaves-webhook", handler: rodonavesWebhook, temPreflight: true },
  { nome: "scheduled-reports", handler: scheduledReports, temPreflight: true },
  { nome: "secure-store", handler: secureStore, temPreflight: true },
  { nome: "send-cotacao-email", handler: sendCotacaoEmail, temPreflight: true },
  {
    nome: "send-password-reset",
    handler: sendPasswordReset,
    temPreflight: true,
  },
  {
    nome: "smart-carrier-selection",
    handler: smartCarrierSelection,
    temPreflight: true,
  },
  { nome: "sync-risk-zones", handler: syncRiskZones, temPreflight: true },
  {
    nome: "eventos-despachante",
    handler: eventosDespachante,
    temPreflight: false,
  },
  { nome: "eventos-inbox", handler: eventosInbox, temPreflight: false },
  { nome: "validate-login", handler: validateLogin, temPreflight: true },
  { nome: "webhook-status", handler: webhookStatus, temPreflight: true },
  {
    nome: "whatsapp-notification",
    handler: whatsappNotification,
    temPreflight: true,
  },
];
