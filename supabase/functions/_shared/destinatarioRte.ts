/**
 * Etapa 087 — destinatario cadastrado na RTE.
 *
 * `getbytaxidregistration` casa o CNPJ por sufixo (devolve vizinhos com o mesmo
 * final), entao quem consome precisa conferir o documento exato antes de usar o
 * cliente. Este modulo faz so isso, sem inventar campo: ausente vira null.
 */

export interface ClienteRte {
  id: number | null;
  nome: string | null;
  documento: string | null;
}

export function documentoSoDigitos(valor: unknown): string {
  return String(valor ?? "").replace(/\D/g, "");
}

function primeiroValor(
  registro: Record<string, unknown>,
  chaves: readonly string[],
): unknown {
  for (const chave of chaves) {
    const valor = registro[chave];
    if (valor !== undefined && valor !== null && String(valor).trim() !== "") {
      return valor;
    }
  }
  return null;
}

/** Lista de clientes de dentro da resposta, aceitando as grafias da API. */
export function registrosDeCliente(resposta: unknown): Record<string, unknown>[] {
  if (!resposta || typeof resposta !== "object") return [];
  const raiz = resposta as Record<string, unknown>;
  for (const chave of ["data", "Data", "result", "Result"]) {
    const interno = raiz[chave];
    if (interno && typeof interno === "object") {
      const achados = registrosDeCliente(interno);
      if (achados.length > 0) return achados;
    }
  }
  if (Array.isArray(resposta)) {
    return resposta.filter(
      (item): item is Record<string, unknown> =>
        !!item && typeof item === "object",
    );
  }
  for (const chave of ["Items", "items", "Customers", "customers", "Clientes"]) {
    const lista = raiz[chave];
    if (Array.isArray(lista)) {
      return lista.filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      );
    }
  }
  if ("PersonId" in raiz || "TaxIdRegistration" in raiz || "CustomerId" in raiz) {
    return [raiz];
  }
  return [];
}

export function idDoClienteRte(resposta: unknown): number | null {
  const registro = registrosDeCliente(resposta)[0];
  if (!registro) return null;
  const valor = primeiroValor(registro, [
    "PersonId",
    "personId",
    "CustomerId",
    "customerId",
    "ClientId",
    "clientId",
    "Id",
    "id",
  ]);
  const numero = Number(valor);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

/**
 * Cliente com o documento exatamente igual (depois de tirar a mascara).
 * `null` quando a RTE so devolveu vizinhos por sufixo.
 */
export function clienteRteExato(
  resposta: unknown,
  documento: unknown,
): ClienteRte | null {
  const alvo = documentoSoDigitos(documento);
  if (alvo === "") return null;
  for (const registro of registrosDeCliente(resposta)) {
    const doRegistro = documentoSoDigitos(
      primeiroValor(registro, [
        "TaxIdRegistration",
        "taxIdRegistration",
        "Cnpj",
        "CNPJ",
        "Cpf",
        "CPF",
        "Documento",
      ]),
    );
    if (doRegistro !== alvo) continue;
    const nome = primeiroValor(registro, [
      "Name",
      "name",
      "TradeName",
      "tradeName",
      "RazaoSocial",
      "razaoSocial",
    ]);
    return {
      id: idDoClienteRte(registro),
      nome: nome === null ? null : String(nome),
      documento: doRegistro,
    };
  }
  return null;
}

export function mensagemSemDestinatario(documento: unknown): string {
  const doc = documentoSoDigitos(documento);
  if (doc === "") return "Informe o CNPJ/CPF do destinatario antes de conferir";
  return `Destinatario ${doc} nao encontrado na RTE — a API casou apenas por sufixo`;
}
