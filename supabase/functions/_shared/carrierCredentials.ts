/**
 * Credenciais de transportadora, so no servidor (etapa 031 do
 * PLANO_TRANSPORTADORAS_200_ETAPAS).
 *
 * A ficha "API" do cadastro gravava endpoint, chave, usuario e senha em
 * `transportadoras.credentials`, que a tela lia de volta: a credencial ficava
 * legivel no navegador e mesmo assim nao era usada, porque as edges leem
 * `Deno.env` (rodonaves-api:244, lalamove-tracking:64, melhor-envio-api:78).
 * Aqui ficam as chaves que cada transportadora espera e o resumo "configurado /
 * nao configurado" que a tela pode mostrar sem ver o valor.
 */
import { isSecretConfigured } from "./secretConfig.ts";

export { isSecretConfigured };

/** Chaves de `Deno.env` que cada transportadora com API consome. */
export const SEGREDOS_POR_TRANSPORTADORA: Readonly<
  Record<string, readonly string[]>
> = {
  rodonaves: ["RODONAVES_USERNAME", "RODONAVES_PASSWORD"],
  lalamove: ["LALAMOVE_API_KEY", "LALAMOVE_API_SECRET"],
  "melhor-envio": ["MELHOR_ENVIO_TOKEN"],
  // Braspress não tem edge própria (usa createRestCarrierAdapter direto), então
  // a URL base também vem de secret — nunca fixa no código (etapa 020 do
  // PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS).
  braspress: ["BRASPRESS_BASE_URL", "BRASPRESS_USER", "BRASPRESS_PASS"],
};

export interface ResumoCredenciais {
  /** A transportadora tem integracao configurada? */
  configurado: boolean;
  /** Nomes das chaves que ainda faltam (nunca o valor). */
  faltando: string[];
}

export interface ResumoDaTransportadora extends ResumoCredenciais {
  slug: string;
  chaves: string[];
  /** Texto pronto para a tela. */
  texto: "configurado" | "não configurado";
}

const TEXTO_NAO_CONFIGURADO = "não configurado";

/** Chaves que a transportadora espera; vazio quando ela nao tem API. */
export function chavesDeSegredo(slug: string): string[] {
  const chaves = SEGREDOS_POR_TRANSPORTADORA[String(slug ?? "").trim().toLowerCase()];
  return chaves ? [...chaves] : [];
}

/**
 * Chaves que valem quando salvas na tela. A URL base fica de fora de proposito:
 * quem trocasse o endereco receberia a senha que esta no ambiente.
 */
export function chavesDaTela(slug: string): string[] {
  return chavesDeSegredo(slug).filter((chave) => !chave.endsWith("_BASE_URL"));
}

export function credenciaisConfiguradas(
  slug: string,
  env: Record<string, string | undefined>,
): ResumoCredenciais {
  const chaves = chavesDeSegredo(slug);
  if (chaves.length === 0) return { configurado: false, faltando: [] };
  const faltando = chaves.filter((chave) => !isSecretConfigured(env[chave]));
  return { configurado: faltando.length === 0, faltando };
}

export function resumoDaTransportadora(
  slug: string,
  env: Record<string, string | undefined>,
): ResumoDaTransportadora {
  const chaves = chavesDeSegredo(slug);
  const resumo = credenciaisConfiguradas(slug, env);
  return {
    slug,
    chaves,
    ...resumo,
    texto: resumo.configurado ? "configurado" : TEXTO_NAO_CONFIGURADO,
  };
}

/** Todos os nomes de chave citados no registro, para a conferencia das secrets. */
export function todasAsChavesDeSegredo(): string[] {
  const nomes = new Set<string>();
  for (const chaves of Object.values(SEGREDOS_POR_TRANSPORTADORA)) {
    for (const chave of chaves) nomes.add(chave);
  }
  return [...nomes].sort();
}