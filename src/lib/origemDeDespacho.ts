/**
 * Etapa 160 do plano de transportadoras: de onde despachar.
 *
 * Compara a mesma carga saindo de cada origem (SP, GO) e indica a melhor
 * considerando preco, prazo e disponibilidade de estoque. Regra pura: sem
 * Supabase e sem tela, para poder ser usada na cotacao e testada sozinha.
 */
export interface EstoqueOrigem {
  /** Unidades do item pedido disponiveis na origem. */
  unidades: number;
  /** Se a origem ainda nao controla estoque, a comparacao nao a penaliza. */
  controlaEstoque?: boolean;
}

export interface OrigemCotada {
  id: string;
  nome: string;
  custo: number | null;
  prazoDias: number | null;
  estoque?: EstoqueOrigem | null;
  erro?: string;
}

export interface OrigemRecomendada {
  id: string;
  nome: string;
  custo: number | null;
  prazoDias: number | null;
  /** Por que esta origem venceu, ou por que foi descartada. */
  motivo: string;
  indisponivel: boolean;
}

export interface RecomendacaoOrigem {
  melhor: OrigemRecomendada | null;
  origens: OrigemRecomendada[];
}

interface OpcoesOrigem {
  /** Unidades pedidas; quando informado, origem sem estoque fica de fora. */
  unidadesPedidas?: number;
  /** Origem que a operacao prefere quando ha empate. */
  origemPreferidaId?: string;
  /** Prazo maximo aceito; acima disso a origem vira ultimo recurso. */
  prazoMaxDias?: number;
}

const numero = (valor: number | null | undefined) =>
  typeof valor === "number" && Number.isFinite(valor) ? valor : null;

function semEstoque(origem: OrigemCotada, unidades?: number): boolean {
  if (unidades === undefined) return false;
  const estoque = origem.estoque;
  if (!estoque || estoque.controlaEstoque === false) return false;
  return estoque.unidades < unidades;
}

function descricao(
  origem: OrigemCotada,
  opcoes: OpcoesOrigem,
  motivoSemEstoque: boolean,
): OrigemRecomendada {
  const custo = numero(origem.custo);
  const prazo = numero(origem.prazoDias);
  let motivo = "cotada";
  if (origem.erro) motivo = origem.erro;
  else if (motivoSemEstoque) {
    motivo = `sem estoque para ${opcoes.unidadesPedidas} unidade(s)`;
  } else if (custo === null || prazo === null) {
    motivo = "cotacao incompleta";
  } else if (
    typeof opcoes.prazoMaxDias === "number" &&
    prazo > opcoes.prazoMaxDias
  ) {
    motivo = `prazo de ${prazo} dia(s) acima do limite de ${opcoes.prazoMaxDias}`;
  }
  return {
    id: origem.id,
    nome: origem.nome,
    custo,
    prazoDias: prazo,
    motivo,
    indisponivel: motivoSemEstoque || !!origem.erro || custo === null || prazo === null,
  };
}

function vence(a: OrigemRecomendada, b: OrigemRecomendada, preferida?: string): boolean {
  if ((a.custo ?? 0) !== (b.custo ?? 0)) return (a.custo ?? 0) < (b.custo ?? 0);
  if (a.prazoDias !== b.prazoDias) return (a.prazoDias ?? 0) < (b.prazoDias ?? 0);
  if (preferida) {
    if (a.id === preferida) return true;
    if (b.id === preferida) return false;
  }
  return a.id < b.id;
}

export function recomendarOrigem(
  origens: OrigemCotada[],
  opcoes: OpcoesOrigem = {},
): RecomendacaoOrigem {
  const avaliadas = origens.map((origem) =>
    descricao(origem, opcoes, semEstoque(origem, opcoes.unidadesPedidas)),
  );

  const limite = opcoes.prazoMaxDias;
  const dentroDoPrazo = (o: OrigemRecomendada) =>
    limite === undefined || (o.prazoDias ?? Infinity) <= limite;

  const disponiveis = avaliadas.filter((o) => !o.indisponivel);
  const noPrazo = disponiveis.filter(dentroDoPrazo);
  const filtrouPorPrazo = noPrazo.length > 0 && noPrazo.length < disponiveis.length;
  const candidatas = noPrazo.length > 0 ? noPrazo : disponiveis;

  let melhor: OrigemRecomendada | null = null;
  for (const candidata of candidatas) {
    if (!melhor || vence(candidata, melhor, opcoes.origemPreferidaId)) {
      melhor = candidata;
    }
  }

  if (melhor && filtrouPorPrazo) {
    melhor.motivo = "melhor preco dentro do prazo limite";
  } else if (melhor) {
    melhor.motivo = "menor custo pelo prazo";
  }

  return { melhor, origens: avaliadas };
}
