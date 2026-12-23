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

const ISO_COM_FUSO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;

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
function occurredAt(valor: unknown, campo: string): string {
  const texto_valor = texto(valor);
  if (!texto_valor) {
    throw new ContractFailure(
      "VALIDATION_FAILED",
      "Campo obrigatorio ausente no contrato v2",
      [{ path: `occurred_at`, code: "required", message: `Informe "${campo}" em ISO com fuso` }],
    );
  }
  const normalizado = texto_valor.replace(" ", "T");
  if (!ISO_COM_FUSO.test(normalizado)) {
    throw new ContractFailure(
      "VALIDATION_FAILED",
      "Campo de data fora do formato ISO com fuso no contrato v2",
      [{ path: "occurred_at", code: "invalid_format", message: `${campo} deve ser ISO 8601 com Z ou offset` }],
    );
  }
  return normalizado;
}

/** Tira as variacoes de nome de data que cada parceiro usa hoje em v1. */
function lerData(
  corpo: Record<string, unknown>,
  campos: readonly string[],
  rotulo: string,
): string {
  for (const campo of campos) {
    if (temData(corpo[campo])) {
      return occurredAt(corpo[campo], `${rotulo}.${campo}`);
    }
  }
  // Sem data no corpo v1 (o que o fuzzer manda e o que a Evolution API manda):
  // recusar com 400 seria recusar trafego legitimo — a data e do envelope, e o
  // momento da chegada e a unica informacao verdadeira que temos.
  // `timestamp` de webhook pode vir em segundos (Lalamove e a maioria dos
  // parceiros) ou milissegundos. Sem separar, 1.7e9 vira 1970 e o evento e
  // gravado no seculo passado.
  // `timestamp` numerico so vale como data se cair numa faixa plausivel: `0` e
  // `-5` passariam a inventar 1970 e gravar o evento no seculo passado.
  const bruto = corpo.timestamp;
  const agoraMs = Date.now();
  if (typeof bruto === "number" && Number.isFinite(bruto)) {
    // Segundos (a maioria dos parceiros) ou milissegundos: 1.7e9 em ms seria 1970.
    const ms = Math.abs(bruto) < 1e11 ? bruto * 1000 : bruto;
    if (ms > Date.UTC(2020, 0, 1) && ms < agoraMs + 86_400_000) {
      return new Date(ms).toISOString();
    }
  }
  return new Date(agoraMs).toISOString();
}

function payloadDe(corpo: Record<string, unknown>): Record<string, unknown> {
  const bruto = corpo.payload ?? corpo.data;
  return bruto && typeof bruto === "object" && !Array.isArray(bruto)
    ? (bruto as Record<string, unknown>)
    : {};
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
    camposDeData: ["occurred_at", "occurredAt", "updated_at", "created_at", "timestamp"],
    campoDoId: ["event_id", "eventId", "carrier_event_id", "id"],
    tipoPadrao: "carrier.status_updated",
  },
  rodonaves: {
    camposDeData: ["occurred_at", "occurredAt", "dataOcorrencia", "data", "timestamp"],
    campoDoId: ["event_id", "eventId", "id", "protocolo", "numeroMinuta"],
    tipoPadrao: "rodonaves.status_updated",
  },
  lalamove: {
    camposDeData: ["occurred_at", "occurredAt", "updatedAt", "eventTime", "timestamp"],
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
 * `v2` passa direto (so confere que e v2 mesmo); `v1` (ou ausente) e traduzido.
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
        { path: "version", code: "invalid_value", message: `Recebido "${versaoDoCorpo}" na versao v2` },
      ]);
    }
    return {
      version: "v2",
      occurred_at: occurredAt(corpo.occurred_at, "occurred_at"),
      event_id: texto(corpo.event_id),
      event_type: texto(corpo.event_type) ?? `${parceiro}.event`,
      payload: payloadDe(corpo),
    };
  }

  const regra = NORMALIZACOES[parceiro];
  if (!regra) {
    throw new ContractFailure("UNSUPPORTED_VERSION", `Sem adaptador v1 para "${parceiro}"`);
  }
  const id = (regra.campoDoId ?? []).map((campo) => texto(corpo[campo])).find(Boolean) ?? null;
  return {
    version: "v2",
    occurred_at: lerData(corpo, regra.camposDeData, parceiro),
    event_id: id,
    event_type: texto(corpo.event_type) ?? texto(corpo.event) ?? texto(corpo.type) ?? regra.tipoPadrao,
    payload: payloadDe(corpo),
  };
}
