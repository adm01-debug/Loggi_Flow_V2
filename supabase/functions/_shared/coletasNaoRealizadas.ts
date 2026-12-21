/**
 * Etapa 085 do PLANO_TRANSPORTADORAS_200_ETAPAS: coleta do dia que nao aconteceu.
 *
 * A RTE baixa a coleta com um evento de "recebida" (tipo de baixa 204/0). Sem
 * esse evento ate o fim do expediente, a coleta foi esquecida — o sistema avisa
 * antes de o fornecedor cobrar de novo.
 */

/** Tipos de baixa que a RTE usa para "coleta recebida". */
export const TIPOS_DE_BAIXA_RECEBIDA = ["204", "0"] as const;

/** Fim do expediente usado como prazo (hora local da operacao). */
export const HORA_FIM_DO_EXPEDIENTE = 18;

export interface ColetaParaAlerta {
  id: string;
  numero_coleta: string;
  status: string;
  data_prevista_coleta: string | null;
  tipo_baixa?: string | null;
}

export interface AlertaDeColeta {
  id: string;
  numero_coleta: string;
  data_prevista_coleta: string;
  /** Horas decorridas desde o prazo do fim do expediente. */
  horas_de_atraso: number;
}

const STATUS_QUE_JA_CONTAM = new Set([
  "em_transito",
  "chegou_expedicao",
  "conferencia_ok",
  "divergencia",
  "finalizada",
]);

function mesmoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Prazo da coleta: fim do expediente do dia previsto. */
export function prazoDaColeta(dataPrevista: string): Date | null {
  const prevista = new Date(dataPrevista);
  if (Number.isNaN(prevista.getTime())) return null;
  const prazo = new Date(prevista);
  prazo.setHours(HORA_FIM_DO_EXPEDIENTE, 0, 0, 0);
  return prazo;
}

export function coletaRecebida(coleta: ColetaParaAlerta): boolean {
  const baixa = (coleta.tipo_baixa ?? "").trim();
  if (baixa && (TIPOS_DE_BAIXA_RECEBIDA as readonly string[]).includes(baixa)) {
    return true;
  }
  return STATUS_QUE_JA_CONTAM.has(coleta.status);
}

/**
 * Coletas previstas para `agora` (mesmo dia), ainda sem baixa de recebimento e
 * com o expediente vencido.
 */
export function coletasNaoRealizadas(
  coletas: ColetaParaAlerta[],
  agora: Date = new Date(),
): AlertaDeColeta[] {
  const alertas: AlertaDeColeta[] = [];
  for (const coleta of coletas) {
    if (!coleta.data_prevista_coleta) continue;
    const prevista = new Date(coleta.data_prevista_coleta);
    if (Number.isNaN(prevista.getTime())) continue;
    if (!mesmoDia(prevista, agora)) continue;
    const prazo = prazoDaColeta(coleta.data_prevista_coleta);
    if (!prazo || agora.getTime() < prazo.getTime()) continue;
    if (coletaRecebida(coleta)) continue;
    alertas.push({
      id: coleta.id,
      numero_coleta: coleta.numero_coleta,
      data_prevista_coleta: coleta.data_prevista_coleta,
      horas_de_atraso: Math.floor(
        (agora.getTime() - prazo.getTime()) / (60 * 60 * 1000),
      ),
    });
  }
  // O prazo e sempre o fim do expediente do dia, entao o desempate util e a
  // hora prevista: a coleta mais cedo do dia aparece primeiro.
  return alertas.sort(
    (a, b) =>
      Date.parse(a.data_prevista_coleta) - Date.parse(b.data_prevista_coleta),
  );
}

/** Texto do alerta, pronto para o painel. */
export function mensagemDoAlerta(alerta: AlertaDeColeta): string {
  return `${alerta.numero_coleta}: coleta prevista para hoje ainda não registrada como recebida.`;
}

/**
 * Etapa 085 item 2 — texto enviado ao WhatsApp operacional da transportadora.
 *
 * O painel usa `mensagemDoAlerta` (frase por coleta). Para a transportadora a
 * mensagem e uma so: a lista do dia, para ela mesma conferir a rota.
 */
export function mensagemParaTransportadora(
  alertas: readonly AlertaDeColeta[],
): string | null {
  if (alertas.length === 0) return null;
  const linhas = alertas.map((alerta) => {
    const prevista = new Date(alerta.data_prevista_coleta);
    const hora = Number.isNaN(prevista.getTime())
      ? ""
      : ` ${String(prevista.getHours()).padStart(2, "0")}:${
        String(prevista.getMinutes()).padStart(2, "0")
      }`;
    return `• ${alerta.numero_coleta}${hora}`;
  });
  const total = alertas.length;
  return (
    `📦 *Loggi Flow - Coleta não realizada*\n\n` +
    (total === 1
      ? "1 coleta prevista para hoje ainda não foi registrada como recebida:"
      : `${total} coletas previstas para hoje ainda não foram registradas como recebidas:`) +
    `\n\n${linhas.join("\n")}\n\nPodem confirmar a coleta?`
  );
}
