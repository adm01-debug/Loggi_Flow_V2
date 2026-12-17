/**
 * Etapa 060 item 3 — atraso em dias úteis para o motor de previsão.
 *
 * `src/lib/rodonaves/freightHealth.ts` já conta dias úteis (fim de semana e
 * feriados nacionais fixos), mas vive no front e o `predict-delays` roda em
 * Deno: a previsão recebia só `dias_em_transito` corridos, então um frete
 * parado no sábado/domingo parecia mais atrasado do que o critério da RTE diz.
 */

/** Feriados nacionais fixos (MM-DD). Móveis não entram — sem calendário. */
export const FERIADOS_NACIONAIS_FIXOS: ReadonlySet<string> = new Set([
  "01-01",
  "04-21",
  "05-01",
  "09-07",
  "10-12",
  "11-02",
  "11-15",
  "11-20",
  "12-25",
]);

function chave(data: Date): string {
  return `${String(data.getUTCMonth() + 1).padStart(2, "0")}-${
    String(data.getUTCDate()).padStart(2, "0")
  }`;
}

function diaUtil(data: Date, feriados: ReadonlySet<string>): boolean {
  const dow = data.getUTCDay();
  if (dow === 0 || dow === 6) return false;
  return !feriados.has(chave(data));
}

/**
 * Dias úteis entre duas datas (exclusivo no fim). 0 quando o fim não é
 * posterior ao início ou quando alguma data é inválida.
 */
export function diasUteisEntre(
  inicio: Date,
  fim: Date,
  feriados: ReadonlySet<string> = FERIADOS_NACIONAIS_FIXOS,
): number {
  if (
    Number.isNaN(inicio.getTime()) ||
    Number.isNaN(fim.getTime()) ||
    fim.getTime() <= inicio.getTime()
  ) {
    return 0;
  }
  let total = 0;
  const cursor = new Date(
    Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), inicio.getUTCDate()),
  );
  const limite = Date.UTC(fim.getUTCFullYear(), fim.getUTCMonth(), fim.getUTCDate());
  let guarda = 0;
  while (cursor.getTime() < limite && guarda < 3660) {
    if (diaUtil(cursor, feriados)) total += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guarda += 1;
  }
  return total;
}

/**
 * Dias úteis já vencidos em relação à previsão. 0 quando a previsão é hoje,
 * no futuro ou inválida — quem não venceu não está atrasado.
 *
 * O dia da previsão não conta (é o último dia no prazo) e o dia de hoje conta
 * quando útil: previsão na quinta e hoje segunda = 2 (sexta e segunda).
 */
export function atrasoEmDiasUteis(
  previsao: string | null | undefined,
  referencia: Date,
  feriados: ReadonlySet<string> = FERIADOS_NACIONAIS_FIXOS,
): number {
  if (!previsao) return 0;
  const data = new Date(previsao);
  if (Number.isNaN(data.getTime())) return 0;
  const inicio = new Date(data.getTime());
  inicio.setUTCDate(inicio.getUTCDate() + 1);
  const fim = new Date(referencia.getTime());
  fim.setUTCDate(fim.getUTCDate() + 1);
  return diasUteisEntre(inicio, fim, feriados);
}
