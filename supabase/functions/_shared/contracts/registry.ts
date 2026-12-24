/**
 * Registro de versoes dos contratos de webhook de terceiro (etapas 113 e 114 do
 * `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`).
 *
 * Cada parceiro declara quais versoes aceita, qual e a padrao e quando cada
 * versao antiga para de funcionar. O registro e a unica fonte: `negociarVersao`
 * so aceita o que estiver aqui, e o painel de versoes le daqui para dizer quem
 * ainda usa v1.
 *
 * `sunset` e a data ISO em que a versao deixa de existir (etapa 122). Depois
 * dela a funcao responde 410 `GONE`, nunca 200 — um evento aceito e descartado
 * em silencio e pior que um recusado com motivo.
 */
import { ERROR_CODES } from "./errorCodes.ts";

export type NomeContrato =
  | "carrier"
  | "rodonaves"
  | "lalamove"
  | "nexus"
  | "melhorenvio";

export type VersaoContrato = "v1" | "v2";

export interface RegistroDeContrato {
  readonly nome: NomeContrato;
  /** Versoes que a funcao aceita, da mais nova para a mais antiga. */
  readonly versoes: readonly VersaoContrato[];
  /** Versao quando o cliente nao pede nenhuma. */
  readonly padrao: VersaoContrato;
  /** Data ISO a partir da qual cada versao depreciada para de funcionar. */
  readonly sunset?: Partial<Record<VersaoContrato, string>>;
  /** URL da versao sucessora, informada em `Link` quando a versao e depreciada. */
  readonly sucessora?: string;
}

/** Chave de idempotencia por parceiro: o evento nao colide entre integracoes. */
export const REGISTRO: Readonly<Record<NomeContrato, RegistroDeContrato>> = {
  carrier: { nome: "carrier", versoes: ["v2", "v1"], padrao: "v1" },
  rodonaves: {
    nome: "rodonaves",
    versoes: ["v2", "v1"],
    padrao: "v1",
    sunset: { v1: "2027-03-31" },
    sucessora: "?v=2",
  },
  lalamove: { nome: "lalamove", versoes: ["v2", "v1"], padrao: "v1" },
  nexus: { nome: "nexus", versoes: ["v2", "v1"], padrao: "v1" },
  melhorenvio: { nome: "melhorenvio", versoes: ["v1"], padrao: "v1" },
};

export function registroDe(nome: NomeContrato): RegistroDeContrato {
  return REGISTRO[nome];
}

/**
 * Versao de destino ainda fora do ar? Verdade so quando existe `sunset` para a
 * versao e a data ja passou. Sem `sunset`, a versao vive para sempre.
 */
export function versaoAposentada(
  nome: NomeContrato,
  versao: VersaoContrato,
  agora: Date = new Date(),
): boolean {
  const limite = REGISTRO[nome].sunset?.[versao];
  if (!limite) return false;
  return new Date(limite).getTime() <= agora.getTime();
}

/** Codigo HTTP com que uma versao aposentada e recusada. */
export const CODIGO_VERSAO_APOSENTADA = ERROR_CODES.UNSUPPORTED_VERSION;

/**
 * Dados de depreciacao de uma versao, no formato que `negociarVersao` espera.
 * `undefined` quando a versao nao tem data de corte.
 */
export function versaoDepreciada(
  nome: NomeContrato,
  versao: VersaoContrato,
): { sunset: string; sucessora: string } | undefined {
  const registro = REGISTRO[nome];
  const sunset = registro.sunset?.[versao];
  if (!sunset) return undefined;
  return { sunset, sucessora: registro.sucessora ?? "?v=2" };
}
