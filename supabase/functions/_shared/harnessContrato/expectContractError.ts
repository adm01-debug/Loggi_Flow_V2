/**
 * Assercao de erro de contrato (etapa 086). Confere o envelope inteiro contra
 * `ContractError` — `code`, status HTTP coerente com o catalogo, `version` e
 * `requestId` — e compara `fields[].path` quando o caso de teste exige.
 */
import { ERROR_CODES } from "../contracts/errorCodes.ts";
import type { ErrorCode } from "../contracts/errorCodes.ts";
import type { ContractError } from "../contracts/errors.ts";
import type { Resposta } from "./invoke.ts";

export interface Esperado {
  status?: number;
  code: ErrorCode;
  /** Caminhos que precisam aparecer em `fields`, na ordem dada. */
  fields?: string[];
  /** Exige que `fields` nao venha vazio (funcoes que ainda nao migraram). */
  exigeFields?: boolean;
}

/** Le e valida o envelope; devolve o objeto tipado ou lanca no primeiro desvio. */
export function lerErroDeContrato(res: Resposta): ContractError {
  if (res.json === null || typeof res.json !== "object") {
    throw new Error(
      `Resposta nao e JSON de erro de contrato (status ${res.status}): ${res.texto.slice(0, 200)}`,
    );
  }
  const erro = res.json as Partial<ContractError>;
  if (typeof erro.code !== "string") {
    throw new Error(`Envelope sem 'code': ${res.texto.slice(0, 200)}`);
  }
  if (!(erro.code in ERROR_CODES)) {
    throw new Error(`Codigo fora do catalogo: ${erro.code}`);
  }
  if (!Array.isArray(erro.fields)) {
    throw new Error(`Envelope sem 'fields' em array: ${res.texto.slice(0, 200)}`);
  }
  if (typeof erro.message !== "string" || erro.message.trim() === "") {
    throw new Error("Envelope sem 'message' legivel");
  }
  if (typeof erro.version !== "string" || erro.version.trim() === "") {
    throw new Error("Envelope sem 'version'");
  }
  if (!(erro.requestId === null || typeof erro.requestId === "string")) {
    throw new Error("Envelope com 'requestId' invalido");
  }
  return erro as ContractError;
}

export function expectContractError(res: Resposta, esperado: Esperado): ContractError {
  const erro = lerErroDeContrato(res);

  const statusEsperado = esperado.status ?? ERROR_CODES[esperado.code];
  if (res.status !== statusEsperado) {
    throw new Error(
      `Status ${res.status}, esperado ${statusEsperado} (code ${esperado.code}): ${res.texto.slice(0, 200)}`,
    );
  }
  if (erro.code !== esperado.code) {
    throw new Error(`code '${erro.code}', esperado '${esperado.code}'`);
  }
  if (esperado.exigeFields && erro.fields.length === 0) {
    throw new Error(`'fields' veio vazio para ${esperado.code}`);
  }
  for (const caminho of esperado.fields ?? []) {
    const achou = erro.fields.some((f) => f.path === caminho);
    if (!achou) {
      throw new Error(
        `fields.path nao tem '${caminho}': ${JSON.stringify(erro.fields)}`,
      );
    }
  }
  return erro;
}
