/**
 * Adaptadores v1 -> v2 dos webhooks de terceiro (etapas 115 a 119).
 *
 * O corpo v2 e o formato que nos queremos: `snake_case`, `occurred_at` em ISO
 * obrigatorio e `version: "v2"`. Terceiro nenhum fala v2 hoje, entao todo mundo
 * entra por v1 e passa por `paraV2` antes do processamento. Com isso existe UM
 * caminho de processamento por webhook (o v2) e o v1 fica isolado neste
 * arquivo — quando o ultimo parceiro migrar (etapa 124), este arquivo sai
 * inteiro.
 *
 * `paraV2` e puro: nao consulta banco nem log. Quem chama decide o que fazer
 * com a recusa.
 */
import { ContractFailure } from "./errors.ts";
import type { VersaoContrato } from "./registry.ts";

const ISO_COM_FUSO =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;

export interface EventoV2 {
  version: "v2";
  occurred_at: string;
  event_id: string | null;
  event_type: string;
  payload: Record<string, unknown>;
}

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() ? valor.trim() : null;
}

/** Campo de data preenchido: ausente, `null` e so-espacos nao contam. */
function temData(valor: unknown): boolean {
  if (valor === undefined || valor === null) return false;
  if (typeof valor === "string") return valor.trim() !== "";
  return true;
}

/**
 * Aceita `occurred_at` cru; recusa ausente ou sem fuso. Um horario sem fuso nao
 * da para ordenar com o resto do barramento — e a ordem errada entre dois
 * eventos muda o status final da entrega.
 */
function occurredAt(valor: unknown): string {
  // Epoch em segundos ou milissegundos (1.7e9 / 1766491200000): vale se cair numa
  // faixa plausivel; `0` e `-5` inventariam 1970 e gravariam o evento no seculo
  // passado, entao caem no fallback abaixo.
  if (typeof valor === "number" && Number.isFinite(valor)) {
    const ms = Math.abs(valor) < 1e11 ? valor * 1000 : valor;
    const agoraMs = Date.now();
    if (ms > Date.UTC(2020, 0, 1) && ms < agoraMs + 86_400_000) {
      return new Date(ms).toISOString();
    }
    return new Date(agoraMs).toISOString();
  }
  const texto_valor = texto(valor);
  if (!texto_valor) {
    // Campo presente com valor inaproveitavel (`false`, `{}`, `"   "`, `0`): nao
    // ha data para ordenar o barramento, mas o evento existe — a chegada e a
    // unica data verdadeira que sobrou.
    return new Date().toISOString();
  }
  const normalizado = texto_valor.replace(" ", "T");
  if (!ISO_COM_FUSO.test(normalizado)) {
    // Data ilegivel no webhook de parceiro (`"-"`, `"ontem"`): recusar perderia
    // o evento inteiro por causa de um campo acessorio. A chegada assume.
    return new Date().toISOString();
  }
  return normalizado;
}

/** Tira as variacoes de nome de data que cada parceiro usa hoje em v1. */
function lerData(
  corpo: Record<string, unknown>,
  campos: readonly string[],
): string {
  for (const campo of campos) {
    if (temData(corpo[campo])) {
      return occurredAt(corpo[campo]);
    }
  }
  // Sem data no corpo v1 (o que o fuzzer manda e o que a Evolution API manda):
  // recusar com 400 seria recusar trafego legitimo — a data e do envelope, e o
  // momento da chegada e a unica informacao verdadeira que temos.
  return new Date().toISOString();
}

/**
 * Campos de negocio do evento.
 *
 * Parceiro que aninha (`payload` ou `data`) entrega o objeto de dentro. Quem
 * NAO aninha — e e a maioria do trafego v1: o proprio `contract.ts` do
 * `carrier-webhook-receiver` declara `carrier_id` e `event_type` no topo —
 * mandava o corpo inteiro na raiz, e aqui ele virava `{}`: o adaptador devolvia
 * `payload: {}` e todo campo de negocio sumia antes do handler. Medido em
 * 2026-12-25 com `paraV2("carrier", { carrier_id: "RTE", event_type:
 * "in_transit", codigo_rastreamento: "RTE1" }, "v1")`, que devolvia
 * `{"version":"v2",...,"payload":{}}`. Com o campo sumido, o `requireString`
 * do handler (que le o corpo adaptado) recusava o evento com 400, e o
 * `carrier_id` usado para achar a entrega saia string vazia.
 *
 * Sem aninhamento o corpo do parceiro E o payload. Os campos de envelope
 * (`event_type`, data, id) ficam repetidos dentro de `payload`, o que nao
 * atrapalha nenhum consumidor — todos leem por nome — e e mais seguro do que
 * escolher o que descartar do corpo de um terceiro.
 */
function payloadDe(corpo: Record<string, unknown>): Record<string, unknown> {
  const bruto = corpo.payload ?? corpo.data;
  if (bruto && typeof bruto === "object" && !Array.isArray(bruto)) {
    return bruto as Record<string, unknown>;
  }
  return corpo;
}

export interface Normalizacao {
  /** Campos que carregam a data do evento no formato v1 do parceiro. */
  camposDeData: readonly string[];
  /** Campo (v1) com o id unico do evento, para idempotencia. */
  campoDoId?: readonly string[];
  /** Valor usado quando o v1 do parceiro nao traz tipo de evento. */
  tipoPadrao: string;
}

export const NORMALIZACOES: Readonly<Record<string, Normalizacao>> = {
  carrier: {
    camposDeData: [
      "occurred_at",
      "occurredAt",
      "updated_at",
      "created_at",
      "timestamp",
    ],
    campoDoId: ["event_id", "eventId", "carrier_event_id", "id"],
    tipoPadrao: "carrier.status_updated",
  },
  rodonaves: {
    camposDeData: [
      "occurred_at",
      "occurredAt",
      "dataOcorrencia",
      "data",
      "timestamp",
    ],
    campoDoId: ["event_id", "eventId", "id", "protocolo", "numeroMinuta"],
    tipoPadrao: "rodonaves.status_updated",
  },
  lalamove: {
    camposDeData: [
      "occurred_at",
      "occurredAt",
      "updatedAt",
      "eventTime",
      "timestamp",
    ],
    campoDoId: ["event_id", "eventId", "orderId", "id"],
    tipoPadrao: "lalamove.status_updated",
  },
  nexus: {
    camposDeData: ["occurred_at", "occurredAt", "created_at", "timestamp"],
    campoDoId: ["event_id", "eventId", "nexus_event_id", "id"],
    tipoPadrao: "nexus.event",
  },
};

/**
 * Converte o corpo cru de qualquer versao para o formato v2.
 * Corpo que SE DECLARA v2 passa direto; corpo v1 cru e traduzido, mesmo quando a
 * versao negociada foi v2 — quem define o formato e o corpo, nao o cabecalho.
 */
export function paraV2(
  parceiro: string,
  corpo: Record<string, unknown>,
  versao: VersaoContrato,
): EventoV2 {
  if (versao === "v2") {
    const versaoDoCorpo = texto(corpo.version);
    if (versaoDoCorpo && versaoDoCorpo !== "v2") {
      throw new ContractFailure("VALIDATION_FAILED", "Corpo nao e v2", [
        {
          path: "version",
          code: "invalid_value",
          message: `Recebido "${versaoDoCorpo}" na versao v2`,
        },
      ]);
    }
    // O criterio de passthrough e `version: "v2"` no CORPO, e nao a versao
    // negociada: nenhum parceiro fala v2 hoje (comentario no topo), entao
    // `x-contract-version: v2` diz o que o cliente aceita na RESPOSTA, enquanto
    // o corpo continua chegando em v1 cru. Tratar negociado como corpo v2 pulava
    // as NORMALIZACOES e descartava o evento: medido em 2026-12-27 com o corpo
    // real da Lalamove (`{"eventType":"ORDER_STATUS_CHANGED","data":{...}}`), que
    // saia 200 `ORDER_STATUS_CHANGED` sem cabecalho e 202
    // `{"success":false,"eventType":"lalamove.event","tratado":false}` com ele.
    // Corpo ja em formato v2 mas sem `version` nao precisa de ramo proprio: cai
    // nas NORMALIZACOES, que procuram `occurred_at`, `event_id` e `event_type`
    // antes dos nomes v1, entao um envelope COMPLETO sai igual. Num envelope
    // incompleto o campo que falta vem do nome v1 (no carrier, `event_type`
    // ausente sai `carrier.status_updated` em vez de `carrier.event`): mais
    // informativo que o rotulo generico, e nao e caso de parceiro real hoje.
    if (versaoDoCorpo === "v2") {
      return {
        version: "v2",
        occurred_at: occurredAt(corpo.occurred_at),
        event_id: texto(corpo.event_id),
        event_type: texto(corpo.event_type) ?? `${parceiro}.event`,
        payload: payloadDe(corpo),
      };
    }
  }

  const regra = NORMALIZACOES[parceiro];
  if (!regra) {
    throw new ContractFailure(
      "UNSUPPORTED_VERSION",
      `Sem adaptador v1 para "${parceiro}"`,
    );
  }
  const id =
    (regra.campoDoId ?? []).map((campo) => texto(corpo[campo])).find(Boolean) ??
    null;
  return {
    version: "v2",
    occurred_at: lerData(corpo, regra.camposDeData),
    event_id: id,
    // `eventType` entra na lista porque e o nome que a Lalamove manda
    // (`{"eventType":"ORDER_STATUS_CHANGED","data":{...}}`, o mesmo que o `v1`
    // de `lalamove-webhook/contract.ts` declara). Sem ele todo evento real caia
    // no `tipoPadrao` `lalamove.status_updated`, batia no `default` do switch do
    // handler e saia 202 "nao tratado": ORDER_STATUS_CHANGED, DRIVER_ASSIGNED e
    // os demais nunca eram processados.
    event_type:
      texto(corpo.event_type) ??
      texto(corpo.eventType) ??
      texto(corpo.event) ??
      texto(corpo.type) ??
      regra.tipoPadrao,
    payload: payloadDe(corpo),
  };
}
