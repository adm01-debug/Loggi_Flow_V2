// Cruzamento entre o catálogo do `carrier-gateway` (etapa 026) e o cadastro de
// `transportadoras`, consumido pela tela da etapa 035 do
// PLANO_TRANSPORTADORAS_200_ETAPAS.
//
// Módulo puro de propósito: não importa React nem Supabase, então o vitest
// cobre a classificação sem rede (mesmo desenho de `carrierGateway.ts`).

/** Espelha `CARRIER_OPERATIONS` de `supabase/functions/_shared/carrierAdapter.ts`. */
export const OPERACOES_TRANSPORTADORA = [
  "quote",
  "book",
  "pickup",
  "track",
  "proof",
  "cancel",
  "coverage",
  "invoices",
] as const;

export type OperacaoTransportadora = (typeof OPERACOES_TRANSPORTADORA)[number];

/** Operações que só leem: podem ser usadas como teste de conexão. */
const OPERACOES_DE_LEITURA: readonly OperacaoTransportadora[] = [
  "coverage",
  "track",
  "invoices",
  "quote",
];

/** O que o `GET carrier-gateway` devolve por transportadora. */
export interface CatalogoTransportadora {
  slug: string;
  label: string;
  operations: OperacaoTransportadora[];
  /**
   * Etapa 031: o gateway diz "configurado / não configurado" a partir dos
   * segredos da edge. O valor da chave nunca chega aqui.
   */
  credenciais?: { configurado: boolean; faltando: string[] };
}

/** Colunas de `transportadoras` que a tela mostra (nenhuma credencial). */
export interface CadastroTransportadora {
  id: string;
  codigo_integracao: string | null;
  nome_fantasia: string;
  razao_social: string;
  api_disponivel: boolean | null;
  homologada: boolean | null;
  data_homologacao: string | null;
  prazo_medio_dias: number | null;
  score_performance: number | null;
  updated_at: string;
}

/**
 * `sem_integracao`: a transportadora existe no catálogo, mas nenhum adaptador
 * foi instalado ainda (caso de `total-express` e `frota`).
 * `cadastro_ausente`: há adaptador, mas nenhuma linha em `transportadoras`
 * aponta para ele por `codigo_integracao`.
 */
export type SituacaoIntegracao =
  | "integrada"
  | "nao_homologada"
  | "api_indisponivel"
  | "cadastro_ausente"
  | "sem_integracao";

export interface LinhaIntegracao {
  slug: string;
  label: string;
  operations: OperacaoTransportadora[];
  cadastro: CadastroTransportadora | null;
  situacao: SituacaoIntegracao;
  /** Rótulo curto para o badge da tela. */
  situacaoLabel: string;
  /**
   * Etapa 031: resumo vindo do gateway ("configurado / não configurado").
   * `null` quando a transportadora não tem credencial própria.
   */
  credenciais: { configurado: boolean; faltando: string[] } | null;
}

/** Texto da tela para o resumo de credenciais da etapa 031. */
export function textoCredenciais(
  credenciais: LinhaIntegracao["credenciais"],
): "configurado" | "não configurado" | "sem credencial" {
  if (!credenciais) return "sem credencial";
  return credenciais.configurado ? "configurado" : "não configurado";
}

const SITUACAO_LABEL: Record<SituacaoIntegracao, string> = {
  integrada: "Integrada",
  nao_homologada: "Não homologada",
  api_indisponivel: "API indisponível",
  cadastro_ausente: "Sem cadastro",
  sem_integracao: "Sem integração",
};

/** Operacao mais barata que prova conectividade, na ordem de preferência. */
export function operacaoDeTeste(
  operations: readonly OperacaoTransportadora[],
): OperacaoTransportadora | null {
  for (const operacao of OPERACOES_DE_LEITURA) {
    if (operations.includes(operacao)) return operacao;
  }
  return null;
}

/**
 * Payload mínimo por operação de teste. Não é payload de negócio: quando a
 * API recusa por dado faltando ela responde 4xx, o que já prova que o link e a
 * credencial chegaram lá.
 */
/** Origem que a Braspress exige para cotar (CEP e CNPJ do remetente). */
export interface OrigemParaTeste {
  cep: string;
  cnpj: string;
}

export function payloadDeTeste(
  slug: string,
  cep: string,
  origem?: OrigemParaTeste | null,
): Record<string, unknown> {
  if (slug === "rodonaves") return { cep };
  if (slug === "braspress") return payloadCotacaoBraspress(cep, origem);
  return {};
}

/**
 * Corpo de cotação Braspress usado só para provar a conexão. Sem origem
 * cadastrada devolve `{}`: a edge recusa antes de chamar a transportadora, e a
 * tela mostra esse motivo em vez de um "conectado" falso.
 */
function payloadCotacaoBraspress(
  cep: string,
  origem?: OrigemParaTeste | null,
): Record<string, unknown> {
  if (!origem?.cep || !origem?.cnpj) return {};
  return {
    cepOrigem: origem.cep,
    cepDestino: cep,
    cnpjRemetente: origem.cnpj,
    cnpjDestinatario: origem.cnpj,
    peso: 1,
    volumes: 1,
    vlrMercadoria: 100,
    tipoFrete: "1",
    modal: "R",
    cubagem: [{ comprimento: 40, largura: 30, altura: 20, volumes: 1 }],
  };
}

export function situacaoDaIntegracao(
  catalogo: CatalogoTransportadora,
  cadastro: CadastroTransportadora | null,
): SituacaoIntegracao {
  if (catalogo.operations.length === 0) return "sem_integracao";
  if (!cadastro) return "cadastro_ausente";
  if (cadastro.api_disponivel === false) return "api_indisponivel";
  if (cadastro.homologada !== true) return "nao_homologada";
  return "integrada";
}

/** Junta catálogo e cadastro. Um cadastro sem adapter aparece como extra. */
export function cruzarIntegracoes(
  catalogo: readonly CatalogoTransportadora[],
  cadastros: readonly CadastroTransportadora[],
): LinhaIntegracao[] {
  const porSlug = new Map<string, CadastroTransportadora>();
  for (const cadastro of cadastros) {
    if (cadastro.codigo_integracao)
      porSlug.set(cadastro.codigo_integracao, cadastro);
  }

  const linhas: LinhaIntegracao[] = catalogo.map((entrada) => {
    const cadastro = porSlug.get(entrada.slug) ?? null;
    const situacao = situacaoDaIntegracao(entrada, cadastro);
    return {
      slug: entrada.slug,
      label: entrada.label,
      operations: entrada.operations,
      cadastro,
      situacao,
      situacaoLabel: SITUACAO_LABEL[situacao],
      credenciais: entrada.credenciais ?? null,
    };
  });

  // Cadastro apontando para um `codigo_integracao` que nenhum adaptador atende:
  // aparece na tela para não sumir silenciosamente do inventário do admin.
  for (const cadastro of cadastros) {
    const codigo = cadastro.codigo_integracao;
    if (!codigo) continue;
    if (catalogo.some((entrada) => entrada.slug === codigo)) continue;
    linhas.push({
      slug: codigo,
      label: cadastro.nome_fantasia || cadastro.razao_social,
      operations: [],
      cadastro,
      situacao: "sem_integracao",
      situacaoLabel: SITUACAO_LABEL.sem_integracao,
      credenciais: null,
    });
  }

  return linhas;
}

export type EstadoDoTeste =
  | "conectado"
  | "credencial_recusada"
  | "respondeu_com_erro"
  | "tempo_esgotado"
  | "instavel"
  | "indisponivel";

export interface ResultadoDoTeste {
  estado: EstadoDoTeste;
  titulo: string;
  detalhe: string;
}

/** O mínimo do envelope que a classificação precisa (evita depender do tipo deno). */
export interface EnvelopeDeTeste {
  ok: boolean;
  latency_ms?: number;
  fetched_at?: string;
  /** Etapa 032: `hml`/`prd` quando o adaptador declara o ambiente da chamada. */
  environment?: string;
  error?: {
    code?: string;
    message?: string;
    retryable?: boolean;
    httpStatus?: number;
  } | null;
}

const TITULO: Record<EstadoDoTeste, string> = {
  conectado: "Conectado",
  credencial_recusada: "Credencial recusada",
  respondeu_com_erro: "Respondeu com erro",
  tempo_esgotado: "Tempo esgotado",
  instavel: "Instável",
  indisponivel: "Indisponível",
};

/**
 * 4xx != queda: a transportadora respondeu e recusou o payload de teste. 401 e
 * 403 são o caso único em que o corpo prova problema de credencial.
 */
export function classificarTeste(envelope: EnvelopeDeTeste): ResultadoDoTeste {
  const resultado = classificarEstado(envelope);
  if (!envelope.environment) return resultado;
  return {
    ...resultado,
    detalhe: `${resultado.detalhe} · ambiente ${envelope.environment}`,
  };
}

function classificarEstado(envelope: EnvelopeDeTeste): ResultadoDoTeste {
  const erro = envelope.error ?? undefined;
  const status = erro?.httpStatus;
  const latencia =
    typeof envelope.latency_ms === "number"
      ? ` em ${envelope.latency_ms} ms`
      : "";

  if (envelope.ok) {
    return {
      estado: "conectado",
      titulo: TITULO.conectado,
      detalhe: `A transportadora respondeu${latencia}.`,
    };
  }

  if (erro?.code === "tempo_esgotado" || status === 504) {
    return {
      estado: "tempo_esgotado",
      titulo: TITULO.tempo_esgotado,
      detalhe: erro?.message || "A transportadora não respondeu no prazo.",
    };
  }

  if (status === 401 || status === 403) {
    return {
      estado: "credencial_recusada",
      titulo: TITULO.credencial_recusada,
      detalhe: erro?.message || "A transportadora recusou a credencial.",
    };
  }

  if (
    status !== undefined &&
    status >= 400 &&
    status < 500 &&
    !erro?.retryable
  ) {
    return {
      estado: "respondeu_com_erro",
      titulo: TITULO.respondeu_com_erro,
      detalhe: erro?.message
        ? `Conexão OK, resposta ${status}: ${erro.message}`
        : `Conexão OK, a API recusou o payload de teste (${status}).`,
    };
  }

  if (erro?.retryable || (status !== undefined && status >= 500)) {
    return {
      estado: "instavel",
      titulo: TITULO.instavel,
      detalhe:
        erro?.message || "Instabilidade da transportadora; vale repetir.",
    };
  }

  return {
    estado: "indisponivel",
    titulo: TITULO.indisponivel,
    detalhe: erro?.message || "Não foi possível falar com a transportadora.",
  };
}

/** Tom do badge por situação; a tela traduz em classe CSS. */
export function situacaoCritica(situacao: SituacaoIntegracao): boolean {
  return situacao === "integrada";
}
