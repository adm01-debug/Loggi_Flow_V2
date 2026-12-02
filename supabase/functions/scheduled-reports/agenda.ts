/**
 * Cálculo de quando o próximo relatório agendado deve sair (ficha 06-03).
 *
 * A tabela `scheduled_reports` guarda `frequency`, `time_of_day`
 * (`time without time zone`), `day_of_week` (0 = domingo) e `day_of_month`,
 * mais `next_send_at`/`last_sent_at`. Até 2026-12-02 **nada** lia esses campos:
 * o relatório só saía quando alguém apertava o botão, embora o plano dissesse
 * "Envio Real". Este módulo é a parte do agendamento que dá para resolver em
 * código; criar o job de `pg_cron` que chama a função é DDL e decisão do dono.
 *
 * **Fuso**: `time_of_day` não guarda fuso, e quem digita "08:00" na tela é um
 * operador no Brasil. O Brasil não tem horário de verão desde 2019, então o
 * deslocamento fixo de 3 horas (UTC-3) é correto hoje. Se o horário de verão
 * voltar, isto precisa de cálculo com fuso de verdade, não de outro número.
 */
export const OFFSET_BRASIL_HORAS = 3;

export type Frequencia = "daily" | "weekly" | "monthly";

export interface Agendamento {
  frequency: string;
  time_of_day: string | null;
  day_of_week?: number | null;
  day_of_month?: number | null;
}

function horaMinuto(timeOfDay: string | null): [number, number] {
  const m = /^(\d{1,2}):(\d{2})/.exec(timeOfDay ?? "");
  if (!m) return [8, 0]; // mesmo default da coluna: 08:00
  return [Number(m[1]), Number(m[2])];
}

/** Monta o instante UTC de um dia local brasileiro na hora pedida. */
function emUtc(ano: number, mes: number, dia: number, h: number, min: number) {
  return new Date(Date.UTC(ano, mes, dia, h + OFFSET_BRASIL_HORAS, min, 0, 0));
}

/** Último dia do mês, para `day_of_month = 31` em fevereiro não virar março. */
function ultimoDia(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
}

/**
 * Próximo envio **estritamente depois** de `referencia`.
 *
 * `referencia` é o momento do envio que acabou de acontecer (ou `now()` na
 * primeira vez). Estritamente depois para o mesmo relatório não disparar duas
 * vezes no mesmo tique do cron.
 */
export function proximoEnvio(referencia: Date, agenda: Agendamento): Date {
  const [h, min] = horaMinuto(agenda.time_of_day);
  const ano = referencia.getUTCFullYear();
  const mes = referencia.getUTCMonth();
  const dia = referencia.getUTCDate();

  if (agenda.frequency === "weekly") {
    const alvo = Math.min(Math.max(agenda.day_of_week ?? 1, 0), 6);
    for (let passo = 0; passo <= 7; passo += 1) {
      const candidato = emUtc(ano, mes, dia + passo, h, min);
      // getUTCDay do instante UTC != dia da semana local quando a hora local
      // cai na virada; por isso o dia da semana sai do horário local.
      const local = new Date(
        candidato.getTime() - OFFSET_BRASIL_HORAS * 3600_000,
      );
      if (candidato > referencia && local.getUTCDay() === alvo)
        return candidato;
    }
    return emUtc(ano, mes, dia + 7, h, min);
  }

  if (agenda.frequency === "monthly") {
    const pedido = Math.min(Math.max(agenda.day_of_month ?? 1, 1), 31);
    for (let passo = 0; passo <= 2; passo += 1) {
      const anoC = ano + Math.floor((mes + passo) / 12);
      const mesC = (mes + passo) % 12;
      const candidato = emUtc(
        anoC,
        mesC,
        Math.min(pedido, ultimoDia(anoC, mesC)),
        h,
        min,
      );
      if (candidato > referencia) return candidato;
    }
  }

  // daily (e qualquer valor inesperado): o próximo horário que ainda não passou
  const hoje = emUtc(ano, mes, dia, h, min);
  return hoje > referencia ? hoje : emUtc(ano, mes, dia + 1, h, min);
}
