/**
 * Etapa 078: validacao local da coleta avulsa antes de chamar a RTE.
 *
 * A RTE recusa o pedido com mensagem generica ("O tomador e obrigatorio");
 * validar aqui evita a chamada e diz qual campo falta, na tela.
 */

export interface CamposColetaManual {
  senderTaxId?: string;
  recipientTaxId?: string;
  pickupDate?: string;
  street?: string;
  number?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  volumes?: string;
  weight?: string;
}

export interface ResultadoColetaManual {
  valido: boolean;
  erros: string[];
}

const soDigitos = (valor: string | undefined) => (valor ?? "").replace(/\D/g, "");

function preenchido(valor: string | undefined): boolean {
  return Boolean((valor ?? "").trim());
}

export function validarColetaManual(
  campos: CamposColetaManual,
): ResultadoColetaManual {
  const erros: string[] = [];

  if (!preenchido(campos.senderTaxId)) {
    erros.push("O remetente e obrigatorio");
  } else if (soDigitos(campos.senderTaxId).length !== 11 && soDigitos(campos.senderTaxId).length !== 14) {
    erros.push("CNPJ/CPF do remetente incompleto");
  }

  if (!preenchido(campos.recipientTaxId)) {
    erros.push("O tomador e obrigatorio");
  } else if (soDigitos(campos.recipientTaxId).length !== 11 && soDigitos(campos.recipientTaxId).length !== 14) {
    erros.push("CNPJ/CPF do tomador incompleto");
  }

  if (!preenchido(campos.pickupDate)) {
    erros.push("A data da coleta e obrigatoria");
  }

  if (!preenchido(campos.street)) erros.push("O logradouro e obrigatorio");
  if (!preenchido(campos.number)) erros.push("O numero do endereco e obrigatorio");
  if (!preenchido(campos.city)) erros.push("A cidade e obrigatoria");
  if (!preenchido(campos.state)) erros.push("O UF e obrigatorio");
  if (soDigitos(campos.zipCode).length !== 8) erros.push("CEP deve ter 8 digitos");

  const volumes = Number(campos.volumes);
  if (!Number.isFinite(volumes) || volumes < 1) {
    erros.push("Informe ao menos 1 volume");
  }

  return { valido: erros.length === 0, erros };
}

/** Resumo curto para o toast de recusa. */
export function primeiroErroDaColeta(resultado: ResultadoColetaManual): string {
  return resultado.erros[0] ?? "";
}
