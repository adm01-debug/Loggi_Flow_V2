/**
 * Traducao do evento do webhook Rodonaves para o status interno da entrega.
 *
 * O mapa antigo era inventado: `1 = entregue`, `2..6 = em_transito`,
 * `7..10 = saiu_entrega`. O dicionario canonico (`rodonaves-events.ts`) diz o
 * contrario — `1` e transferencia e `6` e a entrega —, entao o webhook podia
 * marcar como entregue um pacote que apenas saiu da coleta. Aqui a traducao
 * passa pelo dicionario e nenhuma ocorrencia vira entrega.
 *
 * A serie 80-85 nao existe no dicionario de EventCode: e excecao de extravio
 * (80 total, 81 parcial) e por isso jamais pode resultar em `entregue`.
 */
import {
  normalizeRTEEvent,
  type RTEExceptionCategory,
  type RTEPhase,
} from "./rodonaves-events.ts";

/** Status interno que o webhook pode gravar em `entregas.status`. */
export type StatusDoWebhook = "entregue" | "saiu_entrega" | "em_transito" | "ocorrencia";

/** Tipos aceitos por `ocorrencias.tipo_ocorrencia` (lista de TIPOS_OCORRENCIA). */
export type TipoOcorrencia =
  | "atraso"
  | "avaria"
  | "extravio"
  | "endereco_incorreto"
  | "ausente"
  | "recusa"
  | "documentacao"
  | "outros";

export interface ResultadoWebhook {
  /** `null` quando o codigo nao e reconhecido: o evento e ignorado, nao chutado. */
  status: StatusDoWebhook | null;
  /** So preenchido quando `status = "ocorrencia"`. */
  tipoOcorrencia: TipoOcorrencia | null;
  /** Texto canonico do dicionario, usado na descricao da ocorrencia. */
  rotulo: string;
}

const TIPO_POR_EXCECAO: Readonly<Record<RTEExceptionCategory, TipoOcorrencia>> = {
  tentativa: "ausente",
  recusa: "recusa",
  estabelecimento_fechado: "ausente",
  endereco_nao_localizado: "endereco_incorreto",
  pessoa_nao_localizada: "ausente",
  aguardando_retirada: "outros",
  avaria: "avaria",
  extravio: "extravio",
  reagendado: "atraso",
  devolucao: "recusa",
  parcial: "outros",
};

/** Serie 80-85: excecao de extravio, nunca entrega. */
const EXCECAO_LEGADA: Readonly<Record<string, RTEExceptionCategory>> = {
  "80": "extravio",
  "81": "parcial",
  "82": "extravio",
  "83": "extravio",
  "84": "extravio",
  "85": "extravio",
};

const STATUS_POR_FASE: Readonly<Record<RTEPhase, StatusDoWebhook>> = {
  coletado: "em_transito",
  transferencia: "em_transito",
  distribuicao: "em_transito",
  no_destino: "em_transito",
  em_rota: "saiu_entrega",
  entregue: "entregue",
  desconhecido: "em_transito",
};

function codigoTexto(valor: unknown): string {
  if (typeof valor === "string") return valor.trim();
  if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
  return "";
}

/**
 * Traduz o evento do webhook.
 *
 * `statusCode` legado e tratado como `eventCode`; quando o payload traz
 * `procedaCode`/`eventCode` separados, eles prevalecem. Codigo desconhecido
 * devolve `status: null` para o chamador ignorar o evento.
 */
export function statusDoWebhook(entrada: {
  statusCode?: unknown;
  eventCode?: unknown;
  procedaCode?: unknown;
  descricao?: unknown;
}): ResultadoWebhook {
  const eventCode = codigoTexto(entrada.eventCode) || codigoTexto(entrada.statusCode);
  const procedaCode = codigoTexto(entrada.procedaCode);

  const legado = EXCECAO_LEGADA[eventCode];
  if (legado) {
    return {
      status: "ocorrencia",
      tipoOcorrencia: TIPO_POR_EXCECAO[legado],
      rotulo: codigoTexto(entrada.descricao) || `Rodonaves: codigo ${eventCode}`,
    };
  }

  const evento = normalizeRTEEvent({
    system: "event",
    eventCode: eventCode || undefined,
    procedaCode: procedaCode || undefined,
    description: typeof entrada.descricao === "string" ? entrada.descricao : null,
  });

  if (evento.phase === "desconhecido" && evento.exception === null) {
    return { status: null, tipoOcorrencia: null, rotulo: evento.label };
  }

  if (evento.exception !== null) {
    return {
      status: "ocorrencia",
      tipoOcorrencia: TIPO_POR_EXCECAO[evento.exception],
      rotulo: evento.label,
    };
  }

  return {
    status: STATUS_POR_FASE[evento.phase],
    tipoOcorrencia: null,
    rotulo: evento.label,
  };
}