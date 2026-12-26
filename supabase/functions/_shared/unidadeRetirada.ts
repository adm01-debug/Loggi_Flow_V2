/**
 * Etapa 096: onde o cliente retira a carga quando a RTE entrega no balcao
 * (StepCode 29 / ocorrencia "aguardando retirada").
 *
 * A unidade vem de `malha_cep` (CEP -> unidade que atende) e o endereco de
 * `unidades_transportadora`. Tudo tolerante: unidade sem endereco continua
 * sendo retorno valido, com `disponivel: false` — a tela mostra o que falta em
 * vez de inventar logradouro.
 */

export interface UnidadeDeRetirada {
  codigo: string;
  nome: string | null;
  cidade: string | null;
  uf: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cep: string | null;
  telefone: string | null;
  horarioFuncionamento: string | null;
}

export interface LocalDeRetirada {
  /** `true` quando ha endereco suficiente para o cliente chegar na unidade. */
  disponivel: boolean;
  unidade: UnidadeDeRetirada;
  /** Endereco em uma linha; `null` quando falta logradouro. */
  endereco: string | null;
  cidadeUf: string | null;
  cepFormatado: string | null;
  /** O que falta cadastrar, em texto curto (vazio quando nada falta). */
  pendencias: string[];
}

interface LinhaDeUnidade {
  codigo?: unknown;
  nome?: unknown;
  cidade?: unknown;
  uf?: unknown;
  logradouro?: unknown;
  numero?: unknown;
  complemento?: unknown;
  bairro?: unknown;
  cep?: unknown;
  telefone?: unknown;
  horario_funcionamento?: unknown;
}

const TEXTO = (valor: unknown): string | null => {
  if (typeof valor !== "string") return null;
  const limpo = valor.trim();
  return limpo === "" ? null : limpo;
};

/** CEP no formato 00000-000, para mostrar ao cliente. */
export function cepFormatado(cep: string | null | undefined): string | null {
  const digitos = (cep ?? "").replace(/\D/g, "");
  if (digitos.length !== 8) return null;
  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

/**
 * CEP dentro de um endereco livre (`entregas.endereco_entrega` nao tem coluna
 * propria). Pega a ultima ocorrencia de 00000-000 ou 00000000 — no fim do
 * texto costuma vir o CEP.
 */
export function cepDoEndereco(endereco: string | null | undefined): string | null {
  const texto = endereco ?? "";
  const comHifen = texto.match(/\d{5}-\d{3}/g);
  if (comHifen && comHifen.length > 0) {
    return comHifen[comHifen.length - 1].replace(/\D/g, "");
  }
  const soDigitos = texto.match(/(?<!\d)\d{8}(?!\d)/g);
  if (soDigitos && soDigitos.length > 0) return soDigitos[soDigitos.length - 1];
  return null;
}

export function unidadeDeRetirada(linha: LinhaDeUnidade): UnidadeDeRetirada {
  return {
    codigo: TEXTO(linha.codigo) ?? "",
    nome: TEXTO(linha.nome),
    cidade: TEXTO(linha.cidade),
    uf: TEXTO(linha.uf),
    logradouro: TEXTO(linha.logradouro),
    numero: TEXTO(linha.numero),
    complemento: TEXTO(linha.complemento),
    bairro: TEXTO(linha.bairro),
    cep: TEXTO(linha.cep),
    telefone: TEXTO(linha.telefone),
    horarioFuncionamento: TEXTO(linha.horario_funcionamento),
  };
}

/** Endereco completo da unidade, quando houver logradouro. */
export function localDeRetirada(unidade: UnidadeDeRetirada): LocalDeRetirada {
  const primeiraLinha = [unidade.logradouro, unidade.numero]
    .filter((parte): parte is string => Boolean(parte))
    .join(", ");
  const comComplemento = [primeiraLinha, unidade.complemento]
    .filter((parte): parte is string => Boolean(parte))
    .join(" - ");
  const endereco = Boolean(unidade.logradouro)
    ? [comComplemento, unidade.bairro]
        .filter((parte): parte is string => Boolean(parte))
        .join(", ")
    : null;
  const cidadeUf = [unidade.cidade, unidade.uf]
    .filter((parte): parte is string => Boolean(parte))
    .join("/");

  const pendencias: string[] = [];
  if (!unidade.logradouro) pendencias.push("logradouro");
  if (!unidade.numero) pendencias.push("numero");
  if (!unidade.cidade) pendencias.push("cidade");

  return {
    disponivel: endereco !== null && Boolean(unidade.uf),
    unidade,
    endereco,
    cidadeUf: cidadeUf === "" ? null : cidadeUf,
    cepFormatado: cepFormatado(unidade.cep),
    pendencias,
  };
}

/**
 * Mensagem enviada ao cliente no WhatsApp. Devolve `null` quando nao ha
 * endereco suficiente — mensagem incompleta manda o cliente para o lugar
 * errado.
 */
export function mensagemDeRetirada(entrada: {
  numeroEntrega: string | null | undefined;
  local: LocalDeRetirada;
  previsaoEntrega?: string | null;
}): string | null {
  const { local } = entrada;
  if (!local.disponivel) return null;
  const nomeUnidade = local.unidade.nome ?? local.unidade.codigo;
  const linhas = [
    "📦 *Loggi Flow - Retirada na transportadora*",
    "",
    entrada.numeroEntrega ? `Pedido: *${entrada.numeroEntrega}*` : null,
    `A carga esta disponivel para retirada em: *${nomeUnidade}*`,
    local.endereco ? `Endereco: ${local.endereco}` : null,
    local.cidadeUf ? `Cidade: ${local.cidadeUf}` : null,
    local.cepFormatado ? `CEP: ${local.cepFormatado}` : null,
    local.unidade.telefone ? `Telefone: ${local.unidade.telefone}` : null,
    local.unidade.horarioFuncionamento
      ? `Horario: ${local.unidade.horarioFuncionamento}`
      : null,
    entrada.previsaoEntrega ? `Previsao de chegada: ${entrada.previsaoEntrega}` : null,
    "",
    "Leve um documento com foto e o numero do pedido.",
  ];
  return linhas.filter((linha): linha is string => linha !== null).join("\n");
}
