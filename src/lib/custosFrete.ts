/**
 * Indicadores unitarios de frete (etapa 106).
 *
 * Peso cobrado e o cubado quando existir: e o que a transportadora faturou.
 * Distancia vem da cotacao vinculada a entrega; sem cotacao a entrega nao
 * entra em R$/km, mas continua em R$/kg, R$/pedido e nos totais.
 */

export interface EntregaParaCusto {
  valor_frete?: number | null;
  peso_kg?: number | null;
  peso_cubado_kg?: number | null;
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
