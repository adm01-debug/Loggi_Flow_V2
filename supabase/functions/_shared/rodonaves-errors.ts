/**
 * Traducao dos erros da API Rodonaves.
 *
 * A RTE responde erro no padrao FluentValidation: `errors.{Campo}: string[]`,
 * com mensagem em ingles e nome de campo em camelCase (CepDestino, Peso...).
 * O texto do parceiro nunca vai para a resposta — aqui ele vira um campo +
 * mensagem em portugues, ou uma mensagem de negocio conhecida.
 */

export interface CampoInvalido {
  campo: string;
  mensagem: string;
}

export type CodigoErroTraduzido = "RTE_BAD_REQUEST" | "RTE_UPSTREAM_ERROR";

export interface ErroTraduzido {
  code: CodigoErroTraduzido;
  /** Mensagem pronta para a tela, sempre em portugues. */
  mensagem: string;
  campos: CampoInvalido[];
}

/** Rotulos dos campos que a cotacao e o rastreio enviam. */
const ROTULO_CAMPO: Readonly<Record<string, string>> = {
  ceporigem: "CEP de origem",
  cepdestino: "CEP de destino",
  originzipcode: "CEP de origem",
  destinationzipcode: "CEP de destino",
  peso: "Peso",
  volumes: "Volumes",
  valormercadoria: "Valor da mercadoria",
  cnpjremetente: "CNPJ do remetente",
  taxidregistration: "CNPJ/CPF",
  invoicenumber: "Numero da nota fiscal",
  invoicekey: "Chave da NF-e",
  protocolnumber: "Protocolo",
};

/** Mensagens de negocio da RTE que o operador precisa entender sem jargao. */
const MENSAGENS_NEGOCIO: ReadonlyArray<{ padrao: RegExp; mensagem: string }> = [
  {
    padrao: /usu[aá]rio\s+n[aã]o\s+relacionado\s+ao\s+cnpj/i,
    mensagem:
      "O usuario da integracao nao esta relacionado ao CNPJ da operacao. Fale com a Rodonaves para liberar o acesso.",
  },
  {
    padrao: /n[aã]o\s+localizada\s+unidade/i,
    mensagem:
      "A Rodonaves nao localizou uma unidade que atenda este CEP. Confira o CEP de destino.",
  },
  {
    padrao: /cliente\s+destinat[aá]rio\s+n[aã]o\s+encontrado/i,
    mensagem:
      "O cliente destinatario nao existe no cadastro da Rodonaves. Cadastre o destinatario antes de cotar.",
  },
  {
    padrao: /not\s+related\s+to\s+the\s+cnpj/i,
    mensagem:
      "O usuario da integracao nao esta relacionado ao CNPJ da operacao. Fale com a Rodonaves para liberar o acesso.",
  },
  {
    padrao: /unit\s+not\s+found/i,
    mensagem:
      "A Rodonaves nao localizou uma unidade que atenda este CEP. Confira o CEP de destino.",
  },
];

function texto(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function rotuloDoCampo(campo: string): string {
  return ROTULO_CAMPO[campo.toLowerCase()] ?? campo;
}

/** Mensagem em portugues para as validacoes mais comuns do FluentValidation. */
function traduzMensagemDeCampo(mensagem: string): string {
  if (/must\s+not\s+be\s+empty|is\s+required|must\s+not\s+be\s+null/i.test(mensagem)) {
    return "obrigatorio";
  }
  if (/greater\s+than|must\s+be\s+greater/i.test(mensagem)) {
    return "deve ser maior que zero";
  }
  if (/length|between\s+\d+\s+and\s+\d+/i.test(mensagem)) {
    return "tamanho invalido";
  }
  if (/invalid|not\s+a\s+valid|incorrect\s+format/i.test(mensagem)) {
    return "formato invalido";
  }
  return "valor invalido";
}

/** Extrai `errors.{Campo}: string[] | string` do corpo do FluentValidation. */
export function camposDoErro(corpo: unknown): CampoInvalido[] {
  const record = (corpo ?? {}) as Record<string, unknown>;
  const errors = record.errors;
  if (!errors || typeof errors !== "object" || Array.isArray(errors)) return [];

  const campos: CampoInvalido[] = [];
  for (const [campo, bruto] of Object.entries(errors as Record<string, unknown>)) {
    const mensagens = Array.isArray(bruto) ? bruto : [bruto];
    const primeira = mensagens.map(texto).find((m) => m !== "");
    campos.push({
      campo: rotuloDoCampo(campo),
      mensagem: primeira ? traduzMensagemDeCampo(primeira) : "valor invalido",
    });
  }
  return campos;
}

function mensagemDeNegocio(corpo: unknown): string | null {
  const record = (corpo ?? {}) as Record<string, unknown>;
  const candidatos = [record.title, record.message, record.detail]
    .map(texto)
    .filter((t) => t !== "");
  for (const candidato of candidatos) {
    for (const regra of MENSAGENS_NEGOCIO) {
      if (regra.padrao.test(candidato)) return regra.mensagem;
    }
  }
  return null;
}

/**
 * Traduz o erro da RTE. Devolve `null` quando nao ha nada util a traduzir, e o
 * chamador segue com a mensagem generica do codigo.
 */
export function traduzErroDaRte(
  status: number,
  corpo: string,
): ErroTraduzido | null {
  let parsed: unknown = null;
  try {
    parsed = corpo.trim() === "" ? null : JSON.parse(corpo);
  } catch {
    parsed = null;
  }

  if (status >= 500) {
    return {
      code: "RTE_UPSTREAM_ERROR",
      mensagem:
        "A transportadora respondeu com erro interno. Tente novamente em alguns instantes.",
      campos: [],
    };
  }

  const negocio = mensagemDeNegocio(parsed);
  const campos = camposDoErro(parsed);

  if (campos.length > 0) {
    const detalhe = campos.map((c) => `${c.campo}: ${c.mensagem}`).join("; ");
    return {
      code: "RTE_BAD_REQUEST",
      mensagem: `Revise os dados da solicitacao — ${detalhe}`,
      campos,
    };
  }

  if (negocio) {
    return { code: "RTE_BAD_REQUEST", mensagem: negocio, campos: [] };
  }

  if (status === 400 || status === 422) {
    return {
      code: "RTE_BAD_REQUEST",
      mensagem: "A transportadora recusou a solicitacao. Confira os dados enviados.",
      campos: [],
    };
  }

  return null;
}
