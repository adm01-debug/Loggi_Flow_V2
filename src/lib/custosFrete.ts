/**
 * Indicadores unitarios de frete (etapa 106).
 *
 * Peso cobrado e o cubado quando existir: e o que a transportadora faturou.
 * Distancia vem da cotacao vinculada a entrega; sem cotacao a entrega nao
 * entra em R$/km, mas continua em R$/kg, R$/pedido e nos totais.
 */

export interface EntregaParaCusto {
  valor_frete?: number | null;
  valor_nf?: number | null;
  peso_kg?: number | null;
  peso_cubado_kg?: number | null;
  dimensoes?: MedidasEmbalagem | null;
  cotacoes_frete?: Array<{ distancia_km?: number | null }> | null;
  cliente?: {
    id?: string | null;
    razao_social?: string | null;
    estado?: string | null;
  } | null;
}

export interface GastoPorCliente {
  cliente_id: string;
  cliente_nome: string;
  estado: string | null;
  total_value: number;
  total_deliveries: number;
  avg_value: number;
}

export interface IndicadoresUnitarios {
  total_weight_kg: number;
  total_km: number;
  cost_per_kg: number | null;
  cost_per_km: number | null;
  cost_per_order: number;
}

export interface MargemPorCliente {
  cliente_id: string;
  cliente_nome: string;
  receita: number;
  frete: number;
  margem: number;
  margem_pct: number | null;
  total_deliveries: number;
}

export interface MargemGeral {
  receita: number;
  frete: number;
  margem: number;
  margem_pct: number | null;
  total_deliveries: number;
}

/**
 * Dimensoes da embalagem em cm, no formato que `entregas.dimensoes` guarda
 * (etapa 013): `{"comprimento":n,"largura":n,"altura":n}`. Lido como
 * `unknown` porque o jsonb volta sem tipo do banco.
 */
/** Medida em cm como o jsonb devolve do banco: numero ou string numerica. */
export type MedidaEmCm = number | string | null | undefined;

export interface MedidasEmbalagem {
  comprimento?: MedidaEmCm;
  largura?: MedidaEmCm;
  altura?: MedidaEmCm;
}

/** Fator de cubagem rodoviario do setor, em kg/m3 (etapa 015/046). */
export const FATOR_CUBAGEM_RODOVIARIO = 300;

const medidaEmCm = (valor: MedidaEmCm): number => {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * Peso cubado a partir das dimensoes da embalagem (etapa 046).
 *
 * Devolve `null` quando nao ha como calcular: sem as tres medidas, sem volumes
 * ou com embalagem de volume zero. `null` e a resposta certa porque
 * `pesoCobrado()` precisa cair no peso real, nao em zero.
 */
export function pesoCubadoDaEmbalagem(
  dimensoes: MedidasEmbalagem | null | undefined,
  volumes: number | null | undefined,
  fatorCubagem: number = FATOR_CUBAGEM_RODOVIARIO,
): number | null {
  if (!dimensoes) return null;
  const comprimento = medidaEmCm(dimensoes.comprimento);
  const largura = medidaEmCm(dimensoes.largura);
  const altura = medidaEmCm(dimensoes.altura);
  if (!comprimento || !largura || !altura) return null;
  const qtd = Math.max(1, Math.trunc(Number(volumes) || 0));
  const fator = Number(fatorCubagem);
  if (!Number.isFinite(fator) || fator <= 0) return null;
  const metrosCubicos = (comprimento * largura * altura * qtd) / 1_000_000;
  return Math.round(metrosCubicos * fator * 100) / 100;
}

export const pesoCobrado = (entrega: EntregaParaCusto): number =>
  Number(entrega.peso_cubado_kg ?? entrega.peso_kg ?? 0) || 0;

export const distanciaDaEntrega = (entrega: EntregaParaCusto): number => {
  const cots = entrega.cotacoes_frete ?? [];
  for (const cot of cots) {
    const km = Number(cot?.distancia_km ?? 0);
    if (km > 0) return km;
  }
  return 0;
};

export function agruparCustoPorCliente(
  entregas: EntregaParaCusto[] | null | undefined,
): GastoPorCliente[] {
  if (!entregas?.length) return [];

  const mapa = new Map<
    string,
    { nome: string; estado: string | null; total: number; count: number }
  >();

  entregas.forEach((e) => {
    const id = e.cliente?.id;
    if (!id || !e.valor_frete) return;
    const atual = mapa.get(id) ?? {
      nome: e.cliente?.razao_social ?? "Sem nome",
      estado: e.cliente?.estado ?? null,
      total: 0,
      count: 0,
    };
    atual.total += Number(e.valor_frete);
    atual.count += 1;
    mapa.set(id, atual);
  });

  return Array.from(mapa.entries())
    .map(([id, d]) => ({
      cliente_id: id,
      cliente_nome: d.nome,
      estado: d.estado,
      total_value: d.total,
      total_deliveries: d.count,
      avg_value: d.count > 0 ? d.total / d.count : 0,
    }))
    .sort((a, b) => b.total_value - a.total_value);
}

/**
 * Margem apos o frete (etapa 105): o que sobra do valor da NF depois do frete
 * real. Entra so a entrega com frete e NF preenchidos — sem os dois lados nao
 * ha margem, e entrega sem NF nao pode virar 100% de margem.
 */
export function margemGeral(
  entregas: EntregaParaCusto[] | null | undefined,
): MargemGeral {
  const vazio: MargemGeral = {
    receita: 0,
    frete: 0,
    margem: 0,
    margem_pct: null,
    total_deliveries: 0,
  };
  if (!entregas?.length) return vazio;

  let receita = 0;
  let frete = 0;
  let count = 0;

  entregas.forEach((e) => {
    const v = Number(e.valor_frete ?? 0);
    const nf = Number(e.valor_nf ?? 0);
    if (v <= 0 || nf <= 0) return;
    receita += nf;
    frete += v;
    count += 1;
  });

  if (count === 0) return vazio;
  const margem = receita - frete;
  return {
    receita,
    frete,
    margem,
    margem_pct: receita > 0 ? (margem / receita) * 100 : null,
    total_deliveries: count,
  };
}

export function margemPorCliente(
  entregas: EntregaParaCusto[] | null | undefined,
): MargemPorCliente[] {
  if (!entregas?.length) return [];

  const mapa = new Map<
    string,
    { nome: string; receita: number; frete: number; count: number }
  >();

  entregas.forEach((e) => {
    const id = e.cliente?.id;
    const v = Number(e.valor_frete ?? 0);
    const nf = Number(e.valor_nf ?? 0);
    if (!id || v <= 0 || nf <= 0) return;
    const atual = mapa.get(id) ?? {
      nome: e.cliente?.razao_social ?? "Sem nome",
      receita: 0,
      frete: 0,
      count: 0,
    };
    atual.receita += nf;
    atual.frete += v;
    atual.count += 1;
    mapa.set(id, atual);
  });

  return Array.from(mapa.entries())
    .map(([id, d]) => {
      const margem = d.receita - d.frete;
      return {
        cliente_id: id,
        cliente_nome: d.nome,
        receita: d.receita,
        frete: d.frete,
        margem,
        margem_pct: d.receita > 0 ? (margem / d.receita) * 100 : null,
        total_deliveries: d.count,
      };
    })
    .sort((a, b) => a.margem - b.margem);
}

export function indicadoresUnitarios(
  entregas: EntregaParaCusto[] | null | undefined,
): IndicadoresUnitarios {
  const vazio: IndicadoresUnitarios = {
    total_weight_kg: 0,
    total_km: 0,
    cost_per_kg: null,
    cost_per_km: null,
    cost_per_order: 0,
  };
  if (!entregas?.length) return vazio;

  let custo = 0;
  let peso = 0;
  let km = 0;
  let pedidos = 0;

  entregas.forEach((e) => {
    const valor = Number(e.valor_frete ?? 0);
    if (valor <= 0) return;
    custo += valor;
    pedidos += 1;
    peso += pesoCobrado(e);
    km += distanciaDaEntrega(e);
  });

  return {
    total_weight_kg: peso,
    total_km: km,
    cost_per_kg: peso > 0 ? custo / peso : null,
    cost_per_km: km > 0 ? custo / km : null,
    cost_per_order: pedidos > 0 ? custo / pedidos : 0,
  };
}
