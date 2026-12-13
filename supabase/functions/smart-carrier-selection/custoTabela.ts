// Preco de tabela de frete (tabelas_frete). Mesma regra da cotacao da tela
// (src/hooks/logistics/useFreightQuotation.tsx): a faixa cobre
// peso_min_kg <= peso < peso_max_kg e o valor e taxa_fixa + preco_por_kg x peso.
// A tabela nao tem coluna de valor minimo nem de valor total pronto: antes a
// funcao lia `valor_total`, que nao existe, e toda tabela saia a R$ 0.

export interface LinhaDeTabela {
  peso_min_kg?: unknown;
  peso_max_kg?: unknown;
  preco_por_kg?: unknown;
  taxa_fixa?: unknown;
}

function numeroOuNulo(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

export function tabelaCobrePeso(
  tabela: LinhaDeTabela,
  pesoKg: number,
): boolean {
  const minimo = numeroOuNulo(tabela.peso_min_kg);
  const maximo = numeroOuNulo(tabela.peso_max_kg);
  if (minimo === null || maximo === null) return false;
  return pesoKg >= minimo && pesoKg < maximo;
}

/**
 * Custo em reais, arredondado ao centavo. Devolve null quando a linha nao
 * serve para o peso ou quando falta preco: quem chama deixa a transportadora
 * fora da lista em vez de oferecer frete a R$ 0.
 */
export function custoDaTabela(
  tabela: LinhaDeTabela,
  pesoKg: number,
): number | null {
  if (!Number.isFinite(pesoKg) || pesoKg <= 0) return null;
  if (!tabelaCobrePeso(tabela, pesoKg)) return null;
  const precoPorKg = numeroOuNulo(tabela.preco_por_kg);
  const taxaFixa = numeroOuNulo(tabela.taxa_fixa) ?? 0;
  if (precoPorKg === null || precoPorKg < 0 || taxaFixa < 0) return null;
  const custo = Math.round((taxaFixa + precoPorKg * pesoKg) * 100) / 100;
  return custo > 0 ? custo : null;
}
