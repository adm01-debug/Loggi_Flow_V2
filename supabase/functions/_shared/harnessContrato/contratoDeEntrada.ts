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
import type { Handler } from "./invoke.ts";
import type { CampoDoPayload } from "./negativeCases.ts";

import { handler as carrierWebhookReceiver } from "../../carrier-webhook-receiver/index.ts";
import { handler as lalamoveWebhook } from "../../lalamove-webhook/index.ts";
import { handler as nexusWebhookReceiver } from "../../nexus-webhook-receiver/index.ts";
import { handler as rodonavesWebhook } from "../../rodonaves-webhook/index.ts";

export interface ContratoDeEntrada {
  nome: string;
  handler: Handler;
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
];

/**
 * Funcoes que leem corpo e AINDA validam sem schema Zod ligado ao handler
 * (`requireString`/ifs no proprio arquivo). Cada nome aqui e divida medida, nao
 * dispensa: enquanto estiver nesta lista a funcao recusa payload invalido com
 * envelope proprio, que o front trata caso a caso.
 *
 * Medido em 2026-12-25 com o mapa de contratos de entrada das 49 funcoes.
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
  "eventos-admin",
  "evolution-whatsapp",
  "execute-protocol",
  "external-db-bridge",
  "freight-quote-for-gifts",
  "freight-webhook-dispatch",
  "frete-final-apurar",
  "geocode-address",
  "get-weather-data",
  "ingest-biosync",
  "lalamove-api",
  "lalamove-tracking",
  "lgpd-erase-user",
  "log-login-attempt",
  "log-security-event",
  "melhor-envio-api",
  "new-device-alert",
  "normalize-freight-response",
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
  "webhook-status",
  "whatsapp-notification",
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
