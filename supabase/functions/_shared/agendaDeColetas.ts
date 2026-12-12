/**
 * Etapa 086 do PLANO_TRANSPORTADORAS_200_ETAPAS: agenda de coletas por dia.
 *
 * O calendario logistico ja mostra coleta de todas as transportadoras; o que
 * faltava era a expedicao enxergar o dia que estoura a doca antes de aceitar
 * mais uma coleta. A capacidade vem de configuracao — sem numero de negocio
 * fixo no codigo.
 */

/** Capacidade diaria de doca padrao, em coletas. */
export const CAPACIDADE_DIARIA_PADRAO = 8;

export interface ColetaDaAgenda {
  id: string;
  numero_coleta: string;
  data_prevista_coleta: string;
  status: string;
  transportadora: string | null;
}

export interface DiaDaAgenda {
  /** `yyyy-mm-dd` no fuso local. */
  dia: string;
  total: number;
  capacidade: number;
  excedente: number;
  coletas: ColetaDaAgenda[];
}

export interface ConfiguracaoDaAgenda {
  /** Data (`yyyy-mm-dd`) → capacidade daquele dia. */
  capacidadePorDia?: Record<string, number>;
  capacidadePadrao?: number;
}

/** Chave do dia no fuso local (nunca UTC — coleta das 22h cai no dia certo). */
export function chaveDoDia(data: Date | string): string | null {
  const d = data instanceof Date ? data : new Date(data);
  if (Number.isNaN(d.getTime())) return null;
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function capacidadeDoDia(dia: string, config: ConfiguracaoDaAgenda): number {
  const doDia = config.capacidadePorDia?.[dia];
  if (typeof doDia === "number" && Number.isFinite(doDia) && doDia >= 0) {
    return Math.floor(doDia);
  }
  return config.capacidadePadrao ?? CAPACIDADE_DIARIA_PADRAO;
}

/** `true` quando a coleta ja nao ocupa doca (cancelada/finalizada não contam). */
function ocupaDoca(status: string): boolean {
  return status !== "finalizada";
}

export function montarAgenda(
  coletas: ColetaDaAgenda[],
  config: ConfiguracaoDaAgenda = {},
): DiaDaAgenda[] {
  const porDia = new Map<string, ColetaDaAgenda[]>();
  for (const coleta of coletas) {
    if (!ocupaDoca(coleta.status)) continue;
    const dia = chaveDoDia(coleta.data_prevista_coleta);
    if (!dia) continue;
    const lista = porDia.get(dia) ?? [];
    lista.push(coleta);
    porDia.set(dia, lista);
  }

  return [...porDia.entries()]
    .map(([dia, lista]) => {
      const capacidade = capacidadeDoDia(dia, config);
      const ordenadas = [...lista].sort(
        (a, b) =>
          Date.parse(a.data_prevista_coleta) - Date.parse(b.data_prevista_coleta),
      );
      return {
        dia,
        total: ordenadas.length,
        capacidade,
        excedente: Math.max(0, ordenadas.length - capacidade),
        coletas: ordenadas,
      };
    })
    .sort((a, b) => a.dia.localeCompare(b.dia));
}

/** Texto curto do dia para o calendario. */
export function resumoDoDia(dia: DiaDaAgenda): string {
  if (dia.excedente > 0) {
    return `${dia.total}/${dia.capacidade} — ${dia.excedente} acima da doca`;
  }
  return `${dia.total}/${dia.capacidade} na doca`;
}
