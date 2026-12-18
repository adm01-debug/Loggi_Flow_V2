/**
 * Negociacao de versao do contrato (etapa 024).
 *
 * O cliente pede a versao em `X-Contract-Version` ou em `?v=`. Ausente = `v1`,
 * que e o que todas as edges aceitam hoje. Versao aposentada responde com
 * `Deprecation`, `Sunset` e `Link` para o cliente saber quando quebra.
 */
export const VERSAO_PADRAO = "v1";

export interface NegociacaoDeVersao {
  version: string;
  aceita: boolean;
  /** Cabecalhos a acrescentar na resposta (Deprecation/Sunset/Link). */
  headers: Record<string, string>;
}

export interface VersaoDepreciada {
  sunset: string;
  sucessora: string;
}

export function negociarVersao(
  req: Request,
  versoes: readonly string[],
  depreciadas: Record<string, VersaoDepreciada> = {},
): NegociacaoDeVersao {
  const daUrl = new URL(req.url).searchParams.get("v");
  const pedida =
    req.headers.get("x-contract-version")?.trim() || daUrl?.trim() || "";

  if (!pedida) {
    return { version: versoes[0] ?? VERSAO_PADRAO, aceita: true, headers: {} };
  }
  if (!versoes.includes(pedida)) {
    return { version: pedida, aceita: false, headers: {} };
  }

  const depreciada = depreciadas[pedida];
  if (!depreciada) return { version: pedida, aceita: true, headers: {} };

  return {
    version: pedida,
    aceita: true,
    headers: {
      Deprecation: "true",
      Sunset: depreciada.sunset,
      Link: `<${depreciada.sucessora}>; rel="successor-version"`,
    },
  };
}
