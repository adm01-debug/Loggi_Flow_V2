// Matriz viva de capacidades (etapa 174 do
// PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS): lê o catálogo do
// `carrier-gateway` e mostra, por transportadora, o que ela realmente faz —
// cotação, coleta, rastreio, comprovante, fatura.
//
// Módulo puro de propósito: recebe as operações que o gateway já devolve e não
// importa React nem Supabase, então o vitest cobre a matriz sem rede.
import {
  OPERACOES_TRANSPORTADORA,
  type CatalogoTransportadora,
  type OperacaoTransportadora,
} from "./saudeTransportadoras";

export type Capacidade = OperacaoTransportadora;

const NOME_DA_CAPACIDADE: Record<Capacidade, string> = {
  quote: "Cotação",
  book: "Emissão",
  pickup: "Coleta",
  track: "Rastreio",
  proof: "Comprovante",
  cancel: "Cancelamento",
  coverage: "Cobertura",
  invoices: "Fatura",
};

export interface ColunaDaMatriz {
  operacao: Capacidade;
  label: string;
}

/** As colunas, na ordem do contrato do gateway (a mesma que a tela mostra). */
export function colunasDaMatriz(): ColunaDaMatriz[] {
  return OPERACOES_TRANSPORTADORA.map((operacao) => ({
    operacao,
    label: NOME_DA_CAPACIDADE[operacao],
  }));
}

export const CAPACIDADES: readonly ColunaDaMatriz[] = colunasDaMatriz();

export interface CelulaDaMatriz {
  disponivel: boolean;
  /** Texto para leitor de tela e dica do mouse, nunca só o ícone. */
  rotulo: string;
}

export function celulaDaMatriz(
  operacoes: readonly Capacidade[],
  operacao: Capacidade,
): CelulaDaMatriz {
  const disponivel = operacoes.includes(operacao);
  return {
    disponivel,
    rotulo: `${NOME_DA_CAPACIDADE[operacao]}: ${disponivel ? "sim" : "não"}`,
  };
}

export interface LinhaDaMatriz {
  slug: string;
  label: string;
  operacoes: Capacidade[];
  /** Cadastro de `transportadoras` ligado ao slug, quando existe. */
  nomeDoCadastro: string | null;
  homologada: boolean | null;
  apiDisponivel: boolean | null;
}

/** Cruzamento catálogo × cadastro, na ordem do catálogo. */
export function linhasDaMatriz(
  catalogo: readonly CatalogoTransportadora[],
  cadastros: readonly {
    codigo_integracao: string | null;
    nome_fantasia: string;
    razao_social: string;
    homologada: boolean | null;
    api_disponivel: boolean | null;
  }[],
): LinhaDaMatriz[] {
  return catalogo.map((transportadora) => {
    const codigo = transportadora.slug.replace(/-/g, "_");
    const cadastro = cadastros.find(
      (c) => c.codigo_integracao === codigo || c.codigo_integracao === transportadora.slug,
    );
    return {
      slug: transportadora.slug,
      label: transportadora.label,
      operacoes: [...transportadora.operations],
      nomeDoCadastro: cadastro
        ? cadastro.nome_fantasia || cadastro.razao_social
        : null,
      homologada: cadastro?.homologada ?? null,
      apiDisponivel: cadastro?.api_disponivel ?? null,
    };
  });
}

export function resumoDaMatriz(
  operacoesPorTransportadora: readonly (readonly Capacidade[])[],
): { disponiveis: number; total: number } {
  const disponiveis = operacoesPorTransportadora.reduce(
    (soma, operacoes) => soma + operacoes.length,
    0,
  );
  return {
    disponiveis,
    total: operacoesPorTransportadora.length * OPERACOES_TRANSPORTADORA.length,
  };
}

/** Capacidades que nenhuma transportadora oferece hoje — a lacuna do cadastro. */
export function capacidadesSemCobertura(
  linhas: readonly LinhaDaMatriz[],
): ColunaDaMatriz[] {
  return CAPACIDADES.filter(
    (coluna) => !linhas.some((linha) => linha.operacoes.includes(coluna.operacao)),
  );
}