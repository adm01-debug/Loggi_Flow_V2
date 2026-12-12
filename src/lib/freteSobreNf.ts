/**
 * Etapa 100: frete acima de X% do valor da NF.
 *
 * O prejuizo classico e NF de R$ 5 com frete de R$ 96,89: a entrega custa mais
 * do que o produto transportado. O limite e por tipo de frete (`frete_tipo` do
 * banco: cif, fob, cortesia), porque cortesia legitimamente pode passar de
 * 100% do valor declarado.
 */

export type TipoFrete = "cif" | "fob" | "cortesia";

/** Limites padrao em % do valor da NF. */
export const LIMITES_PADRAO_FRETE_SOBRE_NF: Record<TipoFrete, number> = {
  cif: 30,
  fob: 30,
  // cortesia e amostra: o frete pode custar mais que o brinde declarado
  cortesia: 100,
};

export const CHAVE_LIMITES_FRETE_SOBRE_NF =
  "loggi:frete-sobre-nf:limites:v1";

export type SeveridadeFreteSobreNf = "ok" | "atencao" | "critico";

export interface EntregaFreteNf {
  valor_frete?: number | null;
  valor_nf?: number | null;
  tipo_frete?: string | null;
}

export interface AvaliacaoFreteSobreNf {
  percentual: number;
  limite: number;
  excedido: boolean;
  severidade: SeveridadeFreteSobreNf;
}

export function limiteDoTipo(
  tipo: string | null | undefined,
  limites: Record<TipoFrete, number> = LIMITES_PADRAO_FRETE_SOBRE_NF,
): number {
  const chave = (tipo ?? "cif") as TipoFrete;
  return limites[chave] ?? limites.cif;
}

/**
 * `null` quando nao da para julgar: sem frete, sem NF ou NF zero.
 * Acima do limite ate 2x = atencao; acima de 2x = critico.
 */
export function avaliarFreteSobreNf(
  entrega: EntregaFreteNf,
  limites: Record<TipoFrete, number> = LIMITES_PADRAO_FRETE_SOBRE_NF,
): AvaliacaoFreteSobreNf | null {
  const frete = Number(entrega.valor_frete ?? 0);
  const nf = Number(entrega.valor_nf ?? 0);
  if (frete <= 0 || nf <= 0) return null;

  const percentual = (frete / nf) * 100;
  const limite = limiteDoTipo(entrega.tipo_frete, limites);
  let severidade: SeveridadeFreteSobreNf = "ok";
  if (percentual > limite * 2) severidade = "critico";
  else if (percentual > limite) severidade = "atencao";

  return {
    percentual,
    limite,
    excedido: percentual > limite,
    severidade,
  };
}

export interface LinhaMensalFreteSobreNf {
  mes: string;
  total: number;
  criticos: number;
  pior_percentual: number;
}

/** Relatorio mensal: quantas entregas passaram do limite em cada mes. */
export function agruparFreteSobreNfPorMes(
  itens: Array<{
    created_at?: string | null;
    percentual: number;
    severidade: SeveridadeFreteSobreNf;
  }>,
): LinhaMensalFreteSobreNf[] {
  const mapa = new Map<string, LinhaMensalFreteSobreNf>();

  itens.forEach((i) => {
    if (!i.created_at) return;
    const d = new Date(i.created_at);
    if (Number.isNaN(d.getTime())) return;
    const mes = d.toISOString().slice(0, 7);
    const atual = mapa.get(mes) ?? {
      mes,
      total: 0,
      criticos: 0,
      pior_percentual: 0,
    };
    atual.total += 1;
    if (i.severidade === "critico") atual.criticos += 1;
    if (i.percentual > atual.pior_percentual) {
      atual.pior_percentual = i.percentual;
    }
    mapa.set(mes, atual);
  });

  return Array.from(mapa.values()).sort((a, b) => b.mes.localeCompare(a.mes));
}
