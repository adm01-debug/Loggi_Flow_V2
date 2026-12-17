/**
 * Normalizacao e traducao do endereco resolvido por CEP.
 *
 * A RTE publica o CEP -> endereco em `/webapi/city/zipcodeaddress`
 * (selfattendance 1.99.4, endpoint 4). Como o gateway DNE esta descontinuado e
 * a selfattendance pode responder 403 para o nosso escopo, a cadeia do gateway
 * `rodonaves-api` cai para ViaCEP e depois BrasilAPI. Cada fonte tem nomes de
 * campo diferentes; este modulo traduz para um formato unico e marca a origem,
 * para o operador saber de onde veio o dado.
 */

export type FonteEndereco = "rte_selfattendance" | "viacep" | "brasilapi";

export interface EnderecoResolvido {
  zipCode: string;
  street: string;
  district: string;
  city: string;
  state: string;
  source: FonteEndereco;
  /** `true` quando veio do cache (Redis ou memoria da instancia). */
  cached?: boolean;
}

/** CEP guardado pouco muda: um mes de cache reduz chamada externa sem risco. */
export const CEP_CACHE_TTL_SECONDS = 2_592_000;

export function chaveCacheCep(zip: string): string {
  return `rte:cep:${zip}`;
}

function texto(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Aceita `12345-678`, `12345678` ou numero e devolve os 8 digitos. */
export function normalizaCep(raw: unknown): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "");
  return digits.length === 8 ? digits : null;
}

/**
 * Endereco vindo da selfattendance (`/webapi/city/zipcodeaddress`). Os nomes
 * de campo observados no spec sao `Street`, `District`, `CityName`/`City` e
 * `StateAbbreviation`/`State`; sem cidade a resposta nao serve.
 */
export function enderecoDaRte(
  zip: string,
  data: unknown,
): EnderecoResolvido | null {
  const record = (data ?? {}) as Record<string, unknown>;
  const city = texto(record.CityName) || texto(record.City);
  if (!city) return null;
  return {
    zipCode: zip,
    street: texto(record.Street) || texto(record.Address),
    district: texto(record.District) || texto(record.Neighborhood),
    city,
    state: texto(record.StateAbbreviation) || texto(record.State),
    source: "rte_selfattendance",
  };
}

/** Endereco do ViaCEP. `erro: true` significa CEP inexistente. */
export function enderecoDoViaCep(zip: string, data: unknown): EnderecoResolvido | null {
  const record = (data ?? {}) as Record<string, unknown>;
  if (record.erro === true || record.erro === "true") return null;
  const city = texto(record.localidade);
  if (!city) return null;
  return {
    zipCode: zip,
    street: texto(record.logradouro),
    district: texto(record.bairro),
    city,
    state: texto(record.uf),
    source: "viacep",
  };
}

/** Endereco da BrasilAPI (v2). */
export function enderecoDaBrasilApi(
  zip: string,
  data: unknown,
): EnderecoResolvido | null {
  const record = (data ?? {}) as Record<string, unknown>;
  const city = texto(record.city);
  if (!city) return null;
  return {
    zipCode: zip,
    street: texto(record.street),
    district: texto(record.neighborhood),
    city,
    state: texto(record.state),
    source: "brasilapi",
  };
}
