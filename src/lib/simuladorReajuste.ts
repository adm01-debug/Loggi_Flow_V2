/**
 * Etapa 164 do plano de transportadoras: "e se a tabela subir 10%?".
 *
 * Regra pura, sem Supabase e sem UI: recebe as cotacoes ja calculadas, aplica o
 * reajuste por transportadora e devolve o custo e o prazo antes e depois,
 * indicando se a escolha muda. Sem isso a negociacao com a transportadora era
 * feita no papel.
 */
export interface CotacaoParaSimular {
  transportadora_id: string;
  transportadora_nome: string;
  valor_total: number;
  prazo_dias: number;
}

export interface LinhaSimulada {
  transportadora_id: string;
  transportadora_nome: string;
  valor_original: number;
  valor_simulado: number;
  diferenca: number;
  percentual_aplicado: number;
  prazo_dias: number;
  escolhida_antes: boolean;
  escolhida_depois: boolean;
}

export interface ResultadoReajuste {
  linhas: LinhaSimulada[];
  escolhida_antes: LinhaSimulada | null;
  escolhida_depois: LinhaSimulada | null;
  custo_antes: number;
  custo_depois: number;
  diferenca_custo: number;
  prazo_antes: number;
  prazo_depois: number;
  trocou_transportadora: boolean;
}

const centavos = (valor: number) => Math.round(valor * 100) / 100;

const numero = (valor: number) => (Number.isFinite(valor) ? valor : 0);

function aplicar(valor: number, percentual: number): number {
  const seguro = Math.max(-100, numero(percentual));
  return centavos(numero(valor) * (1 + seguro / 100));
}

function melhor<T extends { transportadora_id: string; prazo_dias: number }>(
  linhas: T[],
  valor: (linha: T) => number,
): T | null {
  let escolhida: T | null = null;
  for (const linha of linhas) {
    if (!escolhida) {
      escolhida = linha;
      continue;
    }
    const preco = valor(linha);
    const precoEscolhido = valor(escolhida);
    const vence =
      preco < precoEscolhido ||
      (preco === precoEscolhido && linha.prazo_dias < escolhida.prazo_dias);
    if (vence) escolhida = linha;
  }
  return escolhida;
}

export function simularReajuste(
  cotacoes: CotacaoParaSimular[],
  percentuais: Record<string, number> = {},
): ResultadoReajuste {
  const base = cotacoes
    .filter((c) => c && c.transportadora_id)
    .map((c) => ({
      transportadora_id: c.transportadora_id,
      transportadora_nome: c.transportadora_nome,
      valor_original: centavos(numero(c.valor_total)),
      valor_simulado: aplicar(c.valor_total, percentuais[c.transportadora_id] ?? 0),
      percentual_aplicado: numero(percentuais[c.transportadora_id] ?? 0),
      prazo_dias: Math.max(0, Math.round(numero(c.prazo_dias))),
    }));

  const antes = melhor(base, (l) => l.valor_original);
  const depois = melhor(base, (l) => l.valor_simulado);

  const linhas: LinhaSimulada[] = base.map((l) => ({
    ...l,
    diferenca: centavos(l.valor_simulado - l.valor_original),
    escolhida_antes: antes?.transportadora_id === l.transportadora_id,
    escolhida_depois: depois?.transportadora_id === l.transportadora_id,
  }));

  const custoAntes = centavos(antes?.valor_original ?? 0);
  const custoDepois = centavos(depois?.valor_simulado ?? 0);

  return {
    linhas,
    escolhida_antes: linhas.find((l) => l.escolhida_antes) ?? null,
    escolhida_depois: linhas.find((l) => l.escolhida_depois) ?? null,
    custo_antes: custoAntes,
    custo_depois: custoDepois,
    diferenca_custo: centavos(custoDepois - custoAntes),
    prazo_antes: antes?.prazo_dias ?? 0,
    prazo_depois: depois?.prazo_dias ?? 0,
    trocou_transportadora:
      !!antes && !!depois && antes.transportadora_id !== depois.transportadora_id,
  };
}
