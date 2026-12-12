/**
 * Etapa 079 item 1: quando uma coleta precisa ser consultada de novo na RTE.
 *
 * A consulta (`getpickupbyprotocol`) e uma chamada paga por coleta, entao o cron
 * nao pode repetir a cada 30 minutos. A regra e: so coletas com protocolo
 * numerico, e no maximo uma consulta a cada `INTERVALO_CONSULTA_HORAS`. A marca
 * da ultima consulta fica no proprio payload da coleta (`consulta_rte_em`).
 */

export const INTERVALO_CONSULTA_HORAS = 3;
/** Teto por rodada do cron, para uma execucao nao segurar o gateway da RTE. */
export const LIMITE_CONSULTAS_POR_RODADA = 12;

type Registro = Record<string, unknown>;

function registroDoPayload(payload: unknown): Registro {
  return payload && typeof payload === "object" ? (payload as Registro) : {};
}

/** Numero de protocolo util para a consulta, ou `null` quando nao ha. */
export function protocoloDaColeta(coleta: {
  protocolo_cotacao?: unknown;
  payload?: unknown;
}): number | null {
  const candidatos: unknown[] = [
    coleta.protocolo_cotacao,
    registroDoPayload(coleta.payload).protocolo_cotacao,
  ];
  for (const candidato of candidatos) {
    const numero =
      typeof candidato === "number" ? candidato : Number(String(candidato ?? ""));
    if (Number.isFinite(numero) && numero > 0) return Math.trunc(numero);
  }
  return null;
}

/**
 * `true` quando a coleta deve ser consultada agora. Sem protocolo nao ha
 * consulta (nao inventa); consulta recente tambem espera o intervalo.
 */
export function precisaConsultarColeta(
  coleta: { protocolo_cotacao?: unknown; payload?: unknown },
  agora: Date = new Date(),
  intervaloHoras: number = INTERVALO_CONSULTA_HORAS,
): boolean {
  if (protocoloDaColeta(coleta) === null) return false;
  const payload = registroDoPayload(coleta.payload);
  const ultima = Date.parse(String(payload.consulta_rte_em ?? ""));
  if (Number.isNaN(ultima)) return true;
  return agora.getTime() - ultima >= intervaloHoras * 3_600_000;
}

/** Janela de datas (ISO) das coletas que o cron visita: hoje e amanha. */
export function janelaDeColetas(agora: Date = new Date()): {
  inicio: string;
  fim: string;
} {
  const inicio = new Date(agora);
  inicio.setHours(0, 0, 0, 0);
  const fim = new Date(inicio);
  fim.setDate(fim.getDate() + 2);
  return { inicio: inicio.toISOString(), fim: fim.toISOString() };
}
