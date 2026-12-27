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

import { handler as carrierWebhookReceiver } from "../../carrier-webhook-receiver/index.ts";
import { handler as eventosAdmin } from "../../eventos-admin/index.ts";
import { handler as evolutionWhatsapp } from "../../evolution-whatsapp/index.ts";
import { handler as freightWebhookDispatch } from "../../freight-webhook-dispatch/index.ts";
import { handler as geocodeAddress } from "../../geocode-address/index.ts";
import { handler as getWeatherData } from "../../get-weather-data/index.ts";
import { handler as ingestBiosync } from "../../ingest-biosync/index.ts";
import { handler as lalamoveWebhook } from "../../lalamove-webhook/index.ts";
import { handler as nexusWebhookReceiver } from "../../nexus-webhook-receiver/index.ts";
import { handler as normalizeFreightResponse } from "../../normalize-freight-response/index.ts";
import { handler as rodonavesWebhook } from "../../rodonaves-webhook/index.ts";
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
  "accuracy-weekly-digest",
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
