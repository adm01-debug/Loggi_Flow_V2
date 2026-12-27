/**
 * Registro das funcoes cujo schema de entrada esta LIGADO ao handler.
 *
 * O repo ja tinha schemas Zod por funcao (`<funcao>/contract.ts`) e o harness
 * de casos negativos (`negativeCases.ts`), mas as duas pontas nunca se
 * encontraram: nenhum `index.ts` importava o seu `contract.ts` — medido em
 * 2026-12-25 com `grep -rn "./contract.ts" supabase/functions --include=*.ts`,
 * que nao devolvia nenhum arquivo de producao. O schema validava a si mesmo no
 * `contract.test.ts` e a recusa de verdade era feita por `requireString` solto,
 * que olhava dois ou tres campos e devolvia um texto livre.
 *
 * Este registro e a lista do que ja esta ligado. `contratoDeEntrada.test.ts`
 * gera os casos negativos de cada entrada (campo ausente, tipo trocado, vazio,
 * nulo) e exige o envelope unico: 422 `VALIDATION_FAILED` com `fields[].path`
 * apontando o campo. Funcao que le corpo e nao esta nem aqui nem em
 * `SEM_SCHEMA_LIGADO` reprova no gate de cobertura — e por isso que a lista de
 * pendencias e explicita, e nao um silencio.
 */
import type { NomeContrato } from "../contracts/registry.ts";
import type { Handler } from "./invoke.ts";
import type { CampoDoPayload } from "./negativeCases.ts";

import { handler as aiLogisticsAssistant } from "../../ai-logistics-assistant/index.ts";
import { handler as braspressSync } from "../../braspress-sync/index.ts";
import { handler as carrierGateway } from "../../carrier-gateway/index.ts";
import { handler as carrierWebhookReceiver } from "../../carrier-webhook-receiver/index.ts";
import { handler as eventosAdmin } from "../../eventos-admin/index.ts";
import { handler as evolutionWhatsapp } from "../../evolution-whatsapp/index.ts";
import { handler as externalDbBridge } from "../../external-db-bridge/index.ts";
import { handler as freightQuoteForGifts } from "../../freight-quote-for-gifts/index.ts";
import { handler as freteFinalApurar } from "../../frete-final-apurar/index.ts";
import { handler as lalamoveApi } from "../../lalamove-api/index.ts";
import { handler as lalamoveTracking } from "../../lalamove-tracking/index.ts";
import { handler as melhorEnvioApi } from "../../melhor-envio-api/index.ts";
import { handler as ocrReceiptProcessor } from "../../ocr-receipt-processor/index.ts";
import { handler as predictDelays } from "../../predict-delays/index.ts";
import { handler as rodonavesApi } from "../../rodonaves-api/index.ts";
import { handler as smartCarrierSelection } from "../../smart-carrier-selection/index.ts";
import { handler as executeProtocol } from "../../execute-protocol/index.ts";
import { handler as freightWebhookDispatch } from "../../freight-webhook-dispatch/index.ts";
import { handler as checkPasswordBreach } from "../../check-password-breach/index.ts";
import { handler as checkRateLimit } from "../../check-rate-limit/index.ts";
import { handler as geocodeAddress } from "../../geocode-address/index.ts";
import { handler as getWeatherData } from "../../get-weather-data/index.ts";
import { handler as ingestBiosync } from "../../ingest-biosync/index.ts";
import { handler as lalamoveWebhook } from "../../lalamove-webhook/index.ts";
import { handler as lgpdEraseUser } from "../../lgpd-erase-user/index.ts";
import { handler as logLoginAttempt } from "../../log-login-attempt/index.ts";
import { handler as logSecurityEvent } from "../../log-security-event/index.ts";
import { handler as newDeviceAlert } from "../../new-device-alert/index.ts";
import { handler as nexusWebhookReceiver } from "../../nexus-webhook-receiver/index.ts";
import { handler as normalizeFreightResponse } from "../../normalize-freight-response/index.ts";
import { handler as notifyClientStatus } from "../../notify-client-status/index.ts";
import { handler as pushSend } from "../../push-send/index.ts";
import { handler as resendEmail } from "../../resend-email/index.ts";
import { handler as rodonavesWebhook } from "../../rodonaves-webhook/index.ts";
import { handler as scheduledReports } from "../../scheduled-reports/index.ts";
import { handler as sendCotacaoEmail } from "../../send-cotacao-email/index.ts";
import { handler as sendPasswordReset } from "../../send-password-reset/index.ts";
import { handler as secureStore } from "../../secure-store/index.ts";
import { handler as validateLogin } from "../../validate-login/index.ts";
import { handler as webhookStatus } from "../../webhook-status/index.ts";
import { handler as whatsappNotification } from "../../whatsapp-notification/index.ts";

export interface ContratoDeEntrada {
  nome: string;
  handler: Handler;
  /**
   * Parceiro no registro de versoes (`_shared/contracts/registry.ts`), quando a
   * funcao negocia versao. Funcao interna nao tem parceiro: `registry.ts` so
   * conhece as integracoes de terceiro, e `versaoNoHandler.test.ts` pula quem
   * nao declara.
   */
  parceiro?: NomeContrato;
  /** Menor payload que o handler aceita hoje. */
  payloadValido: Record<string, unknown>;
  /** Campos exercitados pelos casos negativos. */
  campos: CampoDoPayload[];
  /**
   * `false` quando o schema e `passthrough` de proposito (webhook de terceiro
   * que recebe subconjuntos diferentes por transportadora): chave extra passa.
   */
  recusaCampoExtra: boolean;
  /** Variaveis de ambiente que a funcao exige antes de validar o corpo. */
  env?: Record<string, string>;
  /**
   * Respostas de rede que o caso precisa para CHEGAR ao schema. O stub padrao
   * (`stubFetch.ts`) devolve lista vazia a tudo, o que e o estado de um projeto
   * limpo — mas um handler que confere papel pela tabela `user_roles` le essa
   * lista vazia como "nao e admin" e recusa com 403 antes de validar o corpo
   * (medido em `lgpd-erase-user`: 403 ate no payload valido). Cada entrada casa
   * por trecho da URL.
   */
  respostasDeRede?: { quando: string; corpo: unknown }[];
  /** Nome do cabecalho da assinatura HMAC, quando a funcao exige uma. */
  cabecalhoAssinatura?: string;
  /** Variavel de ambiente com o segredo usado para assinar o corpo do teste. */
  segredoEnvVar?: string;
  /** Cabecalhos fixos (token de servico, versao do contrato, ...). */
  cabecalhos?: Record<string, string>;
  /**
   * Campo que escolhe o ramo do schema (uniao discriminada). Sai de `campos`
   * porque o erro dele nem sempre e reportado no proprio nome: no
   * `nexus-webhook-receiver` o corpo que nao casa com nenhum ramo e recusado em
   * `event` (`nexus-webhook-receiver/contract.ts:89-97`), mesmo quando quem
   * faltou foi `source`. `pathNoErro` e o caminho que o envelope realmente cita.
   */
  discriminador?: {
    nome: string;
    pathNoErro: string;
    /** Variacoes a exercitar. Padrao: todas. */
    variacoes?: ("ausente" | "tipo" | "vazio" | "null")[];
  };
}

export const CONTRATOS_DE_ENTRADA: ContratoDeEntrada[] = [
  {
    nome: "carrier-webhook-receiver",
    parceiro: "carrier",
    handler: carrierWebhookReceiver,
    payloadValido: { carrier_id: "RTE", event_type: "in_transit" },
    campos: [
      { nome: "carrier_id", tipo: "string" },
      { nome: "event_type", tipo: "string" },
    ],
    // `contract.ts` e `.passthrough()`: cada transportadora manda um
    // subconjunto diferente e o evento e gravado como veio.
    recusaCampoExtra: false,
    env: { CARRIER_WEBHOOK_SECRET: "segredo-de-contrato" },
    cabecalhoAssinatura: "x-webhook-signature",
    segredoEnvVar: "CARRIER_WEBHOOK_SECRET",
  },
  {
    nome: "lalamove-webhook",
    parceiro: "lalamove",
    handler: lalamoveWebhook,
    // Corpo cru do parceiro: a Lalamove manda `eventType` em camelCase e os
    // campos do evento dentro de `data` (`lalamove-webhook/contract.ts:71-77`).
    payloadValido: {
      eventType: "ORDER_STATUS_CHANGED",
      data: { orderId: "ORD-CONTRATO-1", status: "COMPLETED" },
    },
    campos: [{ nome: "eventType", tipo: "string" }],
    recusaCampoExtra: false,
    env: { LALAMOVE_API_SECRET: "segredo-de-contrato" },
    cabecalhoAssinatura: "x-lalamove-signature",
    segredoEnvVar: "LALAMOVE_API_SECRET",
  },
  {
    nome: "rodonaves-webhook",
    parceiro: "rodonaves",
    handler: rodonavesWebhook,
    payloadValido: {
      codigo_rastreamento: "RTE123456",
      status_code: "ENTREGUE",
    },
    campos: [
      // `obrigatorio: false` porque o par e alternativo: o schema exige
      // `nf_numero` OU `codigo_rastreamento` e, sem nenhum dos dois, o envelope
      // cita `nf_numero` (`rodonaves-webhook/contract.ts`). Esse caso esta no
      // `discriminador` abaixo, com o caminho que o erro realmente usa.
      { nome: "codigo_rastreamento", tipo: "string", obrigatorio: false },
      { nome: "status_code", tipo: "string" },
    ],
    discriminador: {
      nome: "codigo_rastreamento",
      pathNoErro: "nf_numero",
      variacoes: ["ausente"],
    },
    recusaCampoExtra: false,
    env: { RODONAVES_WEBHOOK_SECRET: "segredo-de-contrato" },
    cabecalhoAssinatura: "x-rodonaves-signature",
    segredoEnvVar: "RODONAVES_WEBHOOK_SECRET",
  },
  {
    nome: "nexus-webhook-receiver",
    parceiro: "nexus",
    handler: nexusWebhookReceiver,
    // Ramo `generic_api` do corpo cru (`nexus-webhook-receiver/contract.ts:41-49`):
    // o outro ramo e o envelope da Evolution (`event: "messages.upsert"`).
    payloadValido: {
      source: "generic_api",
      carrier_id: "RTE",
      text: "evento de contrato",
    },
    campos: [
      { nome: "carrier_id", tipo: "string" },
      { nome: "text", tipo: "string" },
    ],
    discriminador: { nome: "source", pathNoErro: "event" },
    recusaCampoExtra: false,
    env: { NEXUS_WEBHOOK_SECRET: "segredo-de-contrato" },
    cabecalhoAssinatura: "x-webhook-signature",
    segredoEnvVar: "NEXUS_WEBHOOK_SECRET",
  },
  // --- funcoes internas e de integracao, ligadas na mesma leva ---------------
  // Sem `parceiro`: nao negociam versao (nao estao em `_shared/contracts/registry.ts`).
  {
    nome: "evolution-whatsapp",
    handler: evolutionWhatsapp,
    payloadValido: {
      action: "send_text",
      data: {
        instance: "PRINCIPAL",
        phone: "5511999999999",
        message: "mensagem de contrato",
      },
    },
    // `data` com tipo "string": o gerador injeta 12345 e "", os dois recusados
    // no proprio `data`. Com "object" ele injetaria `{}`, que e recusado nos
    // FILHOS (`data.instance`...) e nao no path `data` — medido.
    campos: [{ nome: "data", tipo: "string" }],
    discriminador: { nome: "action", pathNoErro: "action" },
    recusaCampoExtra: false,
    env: {
      EVOLUTION_API_URL: "https://evolution.invalido.teste",
      EVOLUTION_API_KEY: "chave-de-contrato",
    },
    // `requireRole` roda antes da validacao: sem o token de servico todo caso
    // para em 401 e nenhum chega ao schema (`_shared/auth.ts` aceita o token
    // igual a SUPABASE_SERVICE_ROLE_KEY, que `envDeTeste.ts` define).
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "whatsapp-notification",
    handler: whatsappNotification,
    payloadValido: {
      action: "send_status_update",
      entrega_id: "0b8f2b4e-1c2d-4e3f-8a9b-1c2d3e4f5a6b",
    },
    campos: [{ nome: "entrega_id", tipo: "string" }],
    discriminador: { nome: "action", pathNoErro: "action" },
    recusaCampoExtra: false,
    env: {
      SUPABASE_SERVICE_ROLE_KEY: "service-de-teste",
      ZAPP_MENSAGENS_URL: "https://zapp.invalido.teste/external-send-message",
      ZAPP_MENSAGENS_SECRET: "segredo-de-contrato-zapp",
    },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "ingest-biosync",
    handler: ingestBiosync,
    payloadValido: {
      driver_id: "mot-contrato-1",
      vehicle_id: "vei-contrato-1",
      heart_rate: 88,
    },
    campos: [
      { nome: "driver_id", tipo: "string" },
      { nome: "vehicle_id", tipo: "string" },
      { nome: "heart_rate", tipo: "number" },
    ],
    recusaCampoExtra: false,
    env: { INTERNAL_FN_SECRET: "segredo-de-contrato" },
    cabecalhos: { "x-internal-secret": "segredo-de-contrato" },
  },
  {
    nome: "webhook-status",
    handler: webhookStatus,
    payloadValido: {
      action: "notify_status_change",
      data: { entrega_id: "ENT-CONTRATO-1", new_status: "em_rota" },
    },
    campos: [{ nome: "action", tipo: "string" }],
    recusaCampoExtra: false,
    env: { INTERNAL_FN_SECRET: "segredo-de-contrato" },
    cabecalhos: { "x-internal-secret": "segredo-de-contrato" },
  },
  {
    nome: "freight-webhook-dispatch",
    handler: freightWebhookDispatch,
    payloadValido: { event_type: "entrega.criada", payload: {} },
    campos: [{ nome: "event_type", tipo: "string" }],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "normalize-freight-response",
    handler: normalizeFreightResponse,
    payloadValido: { text: "frete R$ 120,00 em 3 dias" },
    campos: [{ nome: "text", tipo: "string" }],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "geocode-address",
    handler: geocodeAddress,
    payloadValido: { address: "Av. Paulista, 1000 - Sao Paulo" },
    campos: [{ nome: "address", tipo: "string" }],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "get-weather-data",
    handler: getWeatherData,
    // A funcao aceita corpo vazio e cai na query string, entao o menor corpo
    // valido e `{}`; a recusa que o schema faz e de TIPO (`lat` nao numerico),
    // exercitada pelo discriminador abaixo.
    payloadValido: {},
    campos: [],
    discriminador: { nome: "lat", pathNoErro: "lat", variacoes: ["tipo"] },
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
<<<<<<< HEAD
  // --- seguranca e LGPD, ligadas na onda 2 ----------------------------------
  {
    nome: "log-security-event",
    handler: logSecurityEvent,
    payloadValido: {
      event_type: "logout",
      description: "sessao encerrada pelo usuario",
    },
    campos: [
      { nome: "event_type", tipo: "string" },
      { nome: "description", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "log-login-attempt",
    handler: logLoginAttempt,
    // Funcao publica: a tela de login a chama antes de haver sessao, entao nao
    // leva cabecalho de autenticacao.
    payloadValido: { email: "contrato@example.com", success: false },
    campos: [
      { nome: "email", tipo: "string" },
      { nome: "success", tipo: "boolean" },
    ],
    recusaCampoExtra: false,
  },
  {
    nome: "validate-login",
    handler: validateLogin,
    payloadValido: { email: "contrato@loggi.teste" },
    campos: [],
    // `email` nao e uniao discriminada, mas o caso "tipo trocado" o handler
    // aceitava: so ausente, vazio e nulo sao recusados — medido.
    discriminador: {
      nome: "email",
      pathNoErro: "email",
      variacoes: ["ausente", "vazio", "null"],
    },
    recusaCampoExtra: false,
  },
  {
    nome: "new-device-alert",
    handler: newDeviceAlert,
    payloadValido: {
      device_info: { browser: "Chrome", os: "Linux", device_type: "desktop" },
      login_time: "2026-12-26T02:00:00Z",
    },
    // `device_info` com tipo "string": o gerador injeta 12345 e "", os dois
    // recusados no proprio `device_info`. Com "object" ele injetaria `{}`, que
    // e recusado nos FILHOS (`device_info.browser`...) e nao nesse path.
    campos: [
      { nome: "device_info", tipo: "string" },
      { nome: "login_time", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: {
      SUPABASE_SERVICE_ROLE_KEY: "service-de-teste",
      RESEND_API_KEY: "chave-de-contrato",
    },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "check-password-breach",
    handler: checkPasswordBreach,
    // Publica de proposito: checa o prefixo do hash contra o k-anonymity do
    // HIBP, e a tela de cadastro a chama antes de existir sessao.
    payloadValido: { prefix: "ABCDE" },
    campos: [{ nome: "prefix", tipo: "string" }],
    recusaCampoExtra: false,
  },
  {
    nome: "check-rate-limit",
    handler: checkRateLimit,
    payloadValido: { ip_address: "203.0.113.9", endpoint: "login" },
    campos: [
      { nome: "ip_address", tipo: "string" },
      { nome: "endpoint", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "secure-store",
    handler: secureStore,
    payloadValido: { action: "encrypt", value: "pii" },
    campos: [
      { nome: "action", tipo: "string" },
      { nome: "value", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "lgpd-erase-user",
    handler: lgpdEraseUser,
    payloadValido: {
      userId: "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01",
      confirm: true,
    },
    campos: [
      { nome: "userId", tipo: "string" },
      { nome: "confirm", tipo: "boolean" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
    // Sem isto o handler le a lista vazia do stub como "nao e admin" e recusa
    // com 403 antes de validar o corpo — nenhum caso chegaria ao schema.
    // `exigir_aal2` entrou em `index.ts:41` com o 2FA de servidor (#1337) e e
    // checado ANTES do corpo: sem a resposta, todo caso para em 401.
    respostasDeRede: [
      { quando: "user_roles", corpo: [{ role: "admin" }] },
      { quando: "exigir_aal2", corpo: true },
    ],
  },
  {
    nome: "notify-client-status",
    handler: notifyClientStatus,
    payloadValido: { entrega_id: "entrega-1" },
    campos: [{ nome: "entrega_id", tipo: "string" }],
    recusaCampoExtra: false,
    env: { INTERNAL_FN_SECRET: "segredo-de-contrato" },
    cabecalhos: { "x-internal-secret": "segredo-de-contrato" },
  },
  {
    nome: "push-send",
    handler: pushSend,
    payloadValido: { title: "Coleta a caminho", body: "Chega em 10 minutos" },
    // `tipo: "array"` nos dois: o handler so aceita texto, e o gerador de
    // "array" injeta `{nao:"array"}` e `[]`, ambos recusados no proprio path.
    // Com `"string"` ele injetaria `""`, que o handler ACEITA hoje (medido:
    // titulo e corpo vazios seguem para o envio), e o caso cobraria uma recusa
    // que nao existe.
    campos: [
      { nome: "title", tipo: "array" },
      { nome: "body", tipo: "array" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "resend-email",
    handler: resendEmail,
    payloadValido: {
      to: "destino@example.com",
      subject: "t",
      html: "<p>t</p>",
    },
    // `to` como "array" porque a recusa sempre cita o campo "to", nunca
    // `to.3`: o schema usa `superRefine` sobre `z.unknown()` para manter o
    // caminho que o cliente ja via.
    campos: [
      { nome: "to", tipo: "array" },
      { nome: "subject", tipo: "string" },
      { nome: "html", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: {
      INTERNAL_FN_SECRET: "segredo-de-contrato",
      RESEND_API_KEY: "re_chave_de_teste",
    },
    cabecalhos: { "x-internal-secret": "segredo-de-contrato" },
  },
  {
    nome: "send-cotacao-email",
    handler: sendCotacaoEmail,
    payloadValido: {
      to: "cotacao@transportadora.com.br",
      transportadora: "Rodonaves",
      origem: "Sao Paulo, SP",
      destino: "Rio de Janeiro, RJ",
    },
    campos: [
      { nome: "to", tipo: "string" },
      { nome: "transportadora", tipo: "string" },
      { nome: "origem", tipo: "string" },
      { nome: "destino", tipo: "string" },
    ],
    recusaCampoExtra: false,
    // `requireUser` (`_shared/auth.ts:38-41`) aceita o service role por
    // comparacao direta, sem rede: por isso o token de teste basta.
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "send-password-reset",
    handler: sendPasswordReset,
    payloadValido: { requestId: "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01" },
    campos: [{ nome: "requestId", tipo: "string" }],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
    // O papel admin e checado em `index.ts:79-88`, ANTES do corpo: sem esta
    // resposta o stub devolve lista vazia, a funcao recusa com 403 e nenhum
    // caso negativo chega ao schema. `exigir_aal2` e o 2FA de servidor (#1337),
    // checado antes ainda: sem ele todo caso para em 401.
    respostasDeRede: [
      { quando: "user_roles", corpo: [{ role: "admin" }] },
      { quando: "exigir_aal2", corpo: true },
    ],
  },
  {
    nome: "scheduled-reports",
    handler: scheduledReports,
    payloadValido: { action: "delete", reportId: "rel-contrato-1" },
    campos: [{ nome: "reportId", tipo: "string" }],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
    discriminador: { nome: "action", pathNoErro: "action" },
  },
  {
    nome: "execute-protocol",
    handler: executeProtocol,
    payloadValido: {
      vehicle_id: "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01",
      protocol_name: "REBOOT_OBD_GATEWAY",
    },
    campos: [
      { nome: "vehicle_id", tipo: "string" },
      { nome: "protocol_name", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  // --- Onda 4: as integracoes de frete e os servicos de IA/ponte. Cada entrada
  // traz so os campos cujo erro o envelope cita no proprio nome; o resto da
  // forma continua coberto pelo `contract.test.ts` de cada funcao.
  {
    // `campos: []` de proposito: `message`, `prompt`, `conversationHistory` e
    // `stream` sao todos `nullish` no schema (nenhum e obrigatorio), entao o
    // gerador de casos negativos nao tem campo que o handler recuse.
    nome: "ai-logistics-assistant",
    handler: aiLogisticsAssistant,
    payloadValido: { message: "Quais alertas criticos agora?" },
    campos: [],
    recusaCampoExtra: false,
    env: {
      SUPABASE_SERVICE_ROLE_KEY: "service-de-teste",
      GOOGLE_API_KEY: "chave-de-teste",
    },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    // Sem campos tambem: o modo em lote (corpo `{}`) e o caminho normal e
    // `envioId` de outro tipo SEGUE aceito (index_test.ts:124). Recusar aqui
    // apertaria o que hoje passa.
    nome: "braspress-sync",
    handler: braspressSync,
    payloadValido: {},
    campos: [],
    recusaCampoExtra: false,
    env: { INTERNAL_FN_SECRET: "segredo-de-contrato" },
    cabecalhos: { "x-internal-secret": "segredo-de-contrato" },
  },
  {
    nome: "carrier-gateway",
    handler: carrierGateway,
    payloadValido: { carrier: "rodonaves", operation: "quote" },
    campos: [
      { nome: "carrier", tipo: "string" },
      { nome: "operation", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "external-db-bridge",
    handler: externalDbBridge,
    payloadValido: { action: "select", table: "clientes" },
    campos: [
      { nome: "action", tipo: "string" },
      { nome: "table", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: {
      SUPABASE_SERVICE_ROLE_KEY: "service-de-teste",
      EXTERNAL_DB_ALLOWED_TABLES: "clientes",
      EXTERNAL_SUPABASE_URL: "https://externo.supabase.co",
      EXTERNAL_SUPABASE_SERVICE_KEY: "externo-de-teste",
    },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    // `x-service-key` nao e HMAC de corpo: `chaveConfere` (contrato.ts) compara
    // o hash da chave com o secret, entao entra como cabecalho fixo e nao como
    // `cabecalhoAssinatura`.
    nome: "freight-quote-for-gifts",
    handler: freightQuoteForGifts,
    payloadValido: {
      origin_cep: "03377-000",
      destination_cep: "01000-000",
      declared_value_brl: 100,
      volumes: [{ height_cm: 10, width_cm: 10, length_cm: 10, weight_g: 500 }],
    },
    campos: [
      { nome: "origin_cep", tipo: "string" },
      { nome: "destination_cep", tipo: "string" },
      { nome: "declared_value_brl", tipo: "number" },
      { nome: "volumes", tipo: "array" },
    ],
    recusaCampoExtra: false,
    env: {
      GIFTS_FREIGHT_SERVICE_KEY: "chave-de-contrato",
      SUPABASE_SERVICE_ROLE_KEY: "service-de-teste",
    },
    cabecalhos: { "x-service-key": "chave-de-contrato" },
  },
  {
    nome: "frete-final-apurar",
    handler: freteFinalApurar,
    payloadValido: {
      entrega_id: "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01",
      frete_real: 42.5,
    },
    campos: [
      { nome: "entrega_id", tipo: "string" },
      { nome: "frete_real", tipo: "number" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "lalamove-api",
    handler: lalamoveApi,
    payloadValido: {
      path: "/quotations",
      method: "POST",
      stops: [{ lat: -23.5614, lng: -46.6559, address: "Av. Paulista, 1000" }],
    },
    campos: [
      { nome: "path", tipo: "string" },
      { nome: "method", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
    discriminador: { nome: "stops", pathNoErro: "stops" },
  },
  {
    nome: "lalamove-tracking",
    handler: lalamoveTracking,
    payloadValido: {
      action: "getDriverLocation",
      orderId: "1234567890123456789",
      driverId: "DRV-2026_0001",
    },
    campos: [
      { nome: "orderId", tipo: "string" },
      { nome: "driverId", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
    discriminador: { nome: "action", pathNoErro: "action" },
  },
  {
    // Sem `discriminador`: `action` e `z.enum` num objeto unico, nao uniao
    // discriminada, e o path do erro ja e sempre "action" — declarar os dois
    // geraria nomes de `Deno.test` repetidos.
    nome: "melhor-envio-api",
    handler: melhorEnvioApi,
    payloadValido: { action: "listarCarrinho" },
    campos: [{ nome: "action", tipo: "string" }],
    recusaCampoExtra: false,
    env: {
      SUPABASE_SERVICE_ROLE_KEY: "service-de-teste",
      MELHOR_ENVIO_TOKEN: "token-de-teste",
    },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "ocr-receipt-processor",
    handler: ocrReceiptProcessor,
    payloadValido: {
      storage_path: "entregas/a.pdf",
      delivery_id: "abcdefghij",
    },
    campos: [
      { nome: "storage_path", tipo: "string" },
      { nome: "delivery_id", tipo: "string" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    // Unica da onda com schema estrito: o corpo so aceita `force`.
    nome: "predict-delays",
    handler: predictDelays,
    payloadValido: {},
    campos: [{ nome: "force", tipo: "boolean", obrigatorio: false }],
    recusaCampoExtra: true,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
  {
    nome: "rodonaves-api",
    handler: rodonavesApi,
    payloadValido: { action: "health-all" },
    campos: [{ nome: "action", tipo: "string" }],
    recusaCampoExtra: false,
    env: { INTERNAL_FN_SECRET: "segredo-de-contrato" },
    cabecalhos: { "x-internal-secret": "segredo-de-contrato" },
  },
  {
    nome: "smart-carrier-selection",
    handler: smartCarrierSelection,
    payloadValido: { estado_destino: "SP", peso_kg: 1 },
    campos: [
      { nome: "estado_destino", tipo: "string" },
      { nome: "peso_kg", tipo: "number" },
    ],
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
=======
  {
    nome: "eventos-admin",
    handler: eventosAdmin,
    // Menor corpo valido de um dos onze ramos: `reprocessar_entrada` le so o
    // UUID do evento (`_shared/eventosAdmin.ts:110-122`). Os outros dez (seis
    // paineis de leitura e quatro acoes) ficam no `eventos-admin/contract.test.ts`,
    // que compara ramo a ramo com `decidirLeitura`/`decidirChamada`.
    payloadValido: {
      acao: "reprocessar_entrada",
      evento_id: "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01",
    },
    campos: [{ nome: "evento_id", tipo: "string" }],
    discriminador: { nome: "acao", pathNoErro: "acao" },
    // `contract.ts` e `.passthrough()`: o handler le so as chaves do ramo e
    // ignora o resto do corpo (`eventos-admin/index.ts:96,128`).
    recusaCampoExtra: false,
    env: { SUPABASE_SERVICE_ROLE_KEY: "service-de-teste" },
    // `requireRole(req, ["admin"])` roda antes da validacao: sem o token de
    // servico todo caso para em 401 e nenhum chega ao schema.
>>>>>>> a1d5a1996 (feat(contratos): eventos-admin passa a validar a entrada por schema)
    cabecalhos: { Authorization: "Bearer service-de-teste" },
  },
];

/**
 * Funcoes que leem corpo e AINDA validam sem schema Zod ligado ao handler
 * (`requireString`/ifs no proprio arquivo). Cada nome aqui e divida medida, nao
 * dispensa: enquanto estiver nesta lista a funcao recusa payload invalido com
 * envelope proprio, que o front trata caso a caso.
 *
 * Medido em 2026-12-27, depois de `eventos-admin` sair daqui para
 * `CONTRATOS_DE_ENTRADA`.
 * Baixar esta lista e o trabalho; subir exige decisao do dono.
 */
export const SEM_SCHEMA_LIGADO: readonly string[] = [
  // Le corpo, mas o corpo e um INTERRUPTOR, nao um payload: o handler so olha
  // `preview === true` (`accuracy-weekly-digest/index.ts:120-133`) e qualquer
  // outro corpo — ausente, malformado, `{preview:"true"}` — cai no fluxo de
  // disparo do cron, que e quem chama a funcao em producao. Ligar um schema
  // aqui transformaria em 422 um corpo que HOJE e aceito como disparo, entao a
  // ligacao nao e so de formato: muda o caminho. Fica como divida medida ate o
  // dono decidir o comportamento do `preview` com tipo errado.
  "accuracy-weekly-digest",
<<<<<<< HEAD
  // Pronto para ligar, parado pela regra de PR concorrente: a #1385 altera a
  // mesma linha de `_shared/eventosAdmin.ts` (`const DESTINO = ...`) que a
  // ligacao precisa exportar. Entra assim que ela mergear.
  "eventos-admin",
=======
  "rodonaves-api",
  "ai-logistics-assistant",
  "braspress-sync",
  "carrier-gateway",
  "check-password-breach",
  "check-rate-limit",
  "execute-protocol",
  "external-db-bridge",
  "freight-quote-for-gifts",
  "frete-final-apurar",
  "lalamove-api",
  "lalamove-tracking",
  "lgpd-erase-user",
  "log-login-attempt",
  "log-security-event",
  "melhor-envio-api",
  "new-device-alert",
  "notify-client-status",
  "ocr-receipt-processor",
  "predict-delays",
  "push-send",
  "resend-email",
  "scheduled-reports",
  "secure-store",
  "send-cotacao-email",
  "send-password-reset",
  "smart-carrier-selection",
  "validate-login",
>>>>>>> a1d5a1996 (feat(contratos): eventos-admin passa a validar a entrada por schema)
] as const;

/**
 * Funcoes que validam o corpo com Zod LIGADO ao handler, mas respondem em
 * envelope proprio, nao no `{ code, message, fields }` dos contratos.
 *
 * `eventos-inbox` e o recebedor da malha de eventos: valida por
 * `EnvelopeSchema.safeParse` em `_shared/promo-tarefas/eventos.ts:87`, chamado
 * pelo handler em `criarHandlerRecebedor`, e recusa com `{ erro }`. O envelope
 * e contrato combinado com os outros sistemas da malha (Champions, Gifts,
 * Design, Estoki), entao trocar o formato aqui quebraria emissor de fora —
 * decisao do dono, nao desta migracao.
 */
export const ZOD_COM_ENVELOPE_PROPRIO: readonly string[] = [
  "eventos-inbox",
] as const;

/**
 * Funcoes que nao leem corpo: cron/diagnostico com `GET`, ou que recusam corpo
 * por `_shared/corpoVazio.ts`. Nao tem contrato de entrada a validar.
 */
export const SEM_CORPO: readonly string[] = [
  "accuracy-meta-monitor",
  "db-health-snapshot",
  "db-health-weekly-report",
  "db-regression-monitor",
  "eventos-despachante",
  "get-client-ip",
  "health",
  "health-check",
  "health-probe",
  "nexus-auto-healing",
  "predict-delays-scheduled",
  "sync-risk-zones",
] as const;
