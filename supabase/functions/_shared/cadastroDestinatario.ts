/**
 * Etapa 088: cadastro automatico do destinatario na RTE.
 *
 * `savecustomer` responde 403 neste contrato (gestao interna da RTE), entao a
 * regra monta o corpo a partir do cliente local e decide sem chamar a API: a
 * flag nasce desligada e cada tentativa deixa uma linha de log.
 */

export interface ClienteParaRte {
  razao_social?: string | null;
  nome_fantasia?: string | null;
  cnpj?: string | null;
  contato_email?: string | null;
  contato_telefone?: string | null;
  endereco_completo?: string | null;
}

export interface CorpoDeCadastro {
  TaxIdRegistration: string;
  Name: string;
  TradeName: string | null;
  Email: string | null;
  Phone: string | null;
  Address: string | null;
}

export interface CadastroMontado {
  corpo: CorpoDeCadastro | null;
  faltando: string[];
}

function limpar(valor: string | null | undefined): string | null {
  if (typeof valor !== "string") return null;
  const texto = valor.trim();
  return texto.length > 0 ? texto : null;
}

/** Documento sem mascara vale so com 11 (CPF) ou 14 (CNPJ) digitos. */
export function documentoDeCadastro(cnpj: string | null | undefined): string | null {
  const digitos = (cnpj ?? "").replace(/\D/g, "");
  return digitos.length === 11 || digitos.length === 14 ? digitos : null;
}

/** Corpo do `savecustomer` a partir do cadastro local; nunca inventa campo. */
export function montarCadastroDeCliente(cliente: ClienteParaRte): CadastroMontado {
  const faltando: string[] = [];
  const documento = documentoDeCadastro(cliente.cnpj);
  const nome = limpar(cliente.razao_social);
  if (documento === null) faltando.push("CNPJ/CPF valido");
  if (nome === null) faltando.push("razao social");
  if (faltando.length > 0) return { corpo: null, faltando };
  return {
    corpo: {
      TaxIdRegistration: documento as string,
      Name: nome as string,
      TradeName: limpar(cliente.nome_fantasia),
      Email: limpar(cliente.contato_email),
      Phone: limpar(cliente.contato_telefone),
      Address: limpar(cliente.endereco_completo),
    },
    faltando,
  };
}

/**
 * Decide se vale tentar cadastrar. So cadastra cliente que ainda nao existe na
 * RTE, com flag ligada e cadastro local completo.
 */
export function deveCadastrarDestinatario(entrada: {
  encontradoNaRte: boolean;
  flagLigada: boolean;
  cliente: ClienteParaRte;
}): { cadastrar: boolean; motivo: string; corpo: CorpoDeCadastro | null } {
  const montado = montarCadastroDeCliente(entrada.cliente);
  if (entrada.encontradoNaRte) {
    return { cadastrar: false, motivo: "ja_existe_na_rte", corpo: montado.corpo };
  }
  if (!entrada.flagLigada) {
    return { cadastrar: false, motivo: "flag_desligada", corpo: montado.corpo };
  }
  if (montado.corpo === null) {
    return { cadastrar: false, motivo: "cadastro_incompleto", corpo: null };
  }
  return { cadastrar: true, motivo: "cliente_novo", corpo: montado.corpo };
}

/** Linha de log da tentativa (uma por cliente, com documento mascarado). */
export function linhaDeLogDoCadastro(entrada: {
  documento: string | null;
  enviado: boolean;
  erro?: string | null;
  quando?: Date;
}): string {
  const quando = (entrada.quando ?? new Date()).toISOString();
  const documento = entrada.documento
    ? `***${entrada.documento.slice(-4)}`
    : "sem-documento";
  const resultado = entrada.enviado
    ? "enviado"
    : entrada.erro
      ? `falhou: ${entrada.erro}`
      : "nao_enviado";
  return `[rte-customer-save] ${quando} documento=${documento} resultado=${resultado}`;
}
