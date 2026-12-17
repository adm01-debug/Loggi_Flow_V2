/**
 * Última e próxima execução de um relatório agendado.
 *
 * `last_sent_at` e `next_send_at` (public.scheduled_reports) são gravados pela
 * edge `scheduled-reports` (rota run-due, chamada pelo cron a cada 10 min).
 * Não existe coluna de status/erro do último envio: falha de envio só aparece
 * em log da edge. O sinal de problema que a tela consegue dar é o atraso:
 * relatório ativo cujo `next_send_at` já passou e o cron não pegou.
 */

/** Tolerância de atraso: 3 ciclos do cron (10 min) antes de sinalizar. */
export const TOLERANCIA_ATRASO_MS = 30 * 60 * 1000;

export const TEXTO_NUNCA_ENVIADO = "Nunca enviado";
export const TEXTO_AGUARDANDO_CICLO = "Aguardando próximo ciclo";

type DataBruta = string | null | undefined;

export interface ExecucaoRelatorioInput {
  is_active: boolean;
  last_sent_at?: DataBruta;
  next_send_at?: DataBruta;
}

export interface ExecucaoRelatorio {
  /** Texto pronto para "Último envio". */
  ultimoEnvio: string;
  /** Texto pronto para "Próximo envio". */
  proximoEnvio: string;
  /** Ativo e `next_send_at` vencido há mais que a tolerância. */
  atrasado: boolean;
  /** Atraso em minutos quando `atrasado`, senão 0. */
  minutosAtraso: number;
}

function paraData(valor: DataBruta): Date | null {
  if (!valor) return null;
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? null : data;
}

/** dd/mm/aaaa HH:mm no fuso de Brasília (o relatório é agendado em horário local). */
export function formatarDataHoraBR(valor: DataBruta): string | null {
  const data = paraData(valor);
  if (!data) return null;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(data)
    .replace(",", "");
}

export function minutosDeAtraso(
  proximoEnvio: DataBruta,
  agora: Date = new Date(),
): number {
  const proximo = paraData(proximoEnvio);
  if (!proximo) return 0;
  return Math.max(0, Math.floor((agora.getTime() - proximo.getTime()) / 60000));
}

export function descreverExecucao(
  relatorio: ExecucaoRelatorioInput,
  agora: Date = new Date(),
): ExecucaoRelatorio {
  const proximo = paraData(relatorio.next_send_at);
  const atrasoMs = proximo ? agora.getTime() - proximo.getTime() : 0;
  const atrasado =
    relatorio.is_active && proximo !== null && atrasoMs > TOLERANCIA_ATRASO_MS;

  return {
    ultimoEnvio:
      formatarDataHoraBR(relatorio.last_sent_at) ?? TEXTO_NUNCA_ENVIADO,
    proximoEnvio:
      formatarDataHoraBR(relatorio.next_send_at) ?? TEXTO_AGUARDANDO_CICLO,
    atrasado,
    minutosAtraso: atrasado
      ? minutosDeAtraso(relatorio.next_send_at, agora)
      : 0,
  };
}
