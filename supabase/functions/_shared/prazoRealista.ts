/**
 * Etapa 094 — prazo realista por rota.
 *
 * O prazo cotado pela transportadora e o prazo contratado, nao o que acontece.
 * Aqui o historico de entregas concluidas responde tres coisas:
 *   * quantos dias o ciclo real levou por UF de destino;
 *   * quanto a entrega atrasou em relacao a previsao gravada;
 *   * quanto os halls da malha (transbordo) empurram o prazo.
 */

export interface EntregaDoHistorico {
  endereco_entrega: string | null;
  data_despacho: string | null;
  data_entrega_efetiva: string | null;
  previsao_entrega?: string | null;
}

export interface MediaDaRota {
  uf: string;
  amostra: number;
  mediaDias: number;
  medianaDias: number;
  /** Media de dias de atraso sobre `previsao_entrega` (positivo = atrasou). */
  atrasoMedio: number | null;
}

const UFS = new Set([
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS",
  "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
  "SP", "SE", "TO",
]);

/** UF no fim do endereco ("..., Sao Paulo - SP, 01310-100"). */
export function ufDoEndereco(endereco: string | null | undefined): string | null {
  if (!endereco) return null;
  const achados = endereco.toUpperCase().match(/\b[A-Z]{2}\b/g) ?? [];
  for (let i = achados.length - 1; i >= 0; i -= 1) {
    if (UFS.has(achados[i])) return achados[i];
  }
  return null;
}

/**
 * Dias entre duas datas. Ciclo de entrega nao aceita negativo (data trocada no
 * cadastro); atraso aceita — entregar antes da previsao e informacao, nao erro.
 */
const emDias = (
  de: string | null,
  ate: string | null,
  permitirNegativo = false,
): number | null => {
  if (!de || !ate) return null;
  const inicio = new Date(de);
  const fim = new Date(ate);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) return null;
  const dias = Math.round((fim.getTime() - inicio.getTime()) / 86_400_000);
  return dias < 0 && !permitirNegativo ? null : dias;
};

const media = (valores: number[]) =>
  valores.length === 0
    ? 0
    : valores.reduce((soma, valor) => soma + valor, 0) / valores.length;

const mediana = (valores: number[]) => {
  if (valores.length === 0) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 0
    ? (ordenados[meio - 1] + ordenados[meio]) / 2
    : ordenados[meio];
};

/**
 * Agrupa o historico por UF de destino. Entregas sem despacho, sem data
 * efetiva ou sem UF reconhecivel ficam fora — media com dado faltando mente.
 */
export function mediasPorDestino(
  entregas: EntregaDoHistorico[],
): MediaDaRota[] {
  const porUf = new Map<string, { dias: number[]; atrasos: number[] }>();

  for (const entrega of entregas) {
    const uf = ufDoEndereco(entrega.endereco_entrega);
    const dias = emDias(entrega.data_despacho, entrega.data_entrega_efetiva);
    if (!uf || dias === null) continue;

    const atual = porUf.get(uf) ?? { dias: [], atrasos: [] };
    atual.dias.push(dias);

    const atraso = emDias(
      entrega.previsao_entrega ?? null,
      entrega.data_entrega_efetiva,
      true,
    );
    if (atraso !== null) atual.atrasos.push(atraso);

    porUf.set(uf, atual);
  }

  return [...porUf.entries()]
    .map(([uf, dados]) => ({
      uf,
      amostra: dados.dias.length,
      mediaDias: Number(media(dados.dias).toFixed(1)),
      medianaDias: mediana(dados.dias),
      atrasoMedio:
        dados.atrasos.length === 0
          ? null
          : Number(media(dados.atrasos).toFixed(1)),
    }))
    .sort((a, b) => b.amostra - a.amostra || b.mediaDias - a.mediaDias);
}

/** Cada hall alem do primeiro (transbordo) soma um dia, com teto de 3. */
export function fatorDeHalls(halls: string[] | null | undefined): number {
  const unicos = new Set(
    (halls ?? []).map((hall) => String(hall ?? "").trim()).filter(Boolean),
  );
  return Math.min(Math.max(unicos.size - 1, 0), 3);
}

/** Prazo cotado + halls, comparado com a media real da rota. */
export function compararPrazo(
  cotado: number | null,
  mediaReal: number | null,
  halls: string[] | null | undefined = [],
): {
  prazoAjustado: number | null;
  diferenca: number | null;
  leitura: "ok" | "otimista" | "pessimista" | "sem_historico";
} {
  if (cotado === null || mediaReal === null) {
    return { prazoAjustado: cotado, diferenca: null, leitura: "sem_historico" };
  }
  const prazoAjustado = cotado + fatorDeHalls(halls);
  const diferenca = Number((mediaReal - prazoAjustado).toFixed(1));
  const leitura =
    diferenca > 1 ? "otimista" : diferenca < -1 ? "pessimista" : "ok";
  return { prazoAjustado, diferenca, leitura };
}
