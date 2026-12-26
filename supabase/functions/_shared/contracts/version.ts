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
  /**
   * Etapa 122: a versao pedida passou do `sunset`. `aceita` continua `false`
   * para o chamador recusar, e aqui fica explicito que o motivo e aposentadoria
   * (410) e nao versao inexistente (400 `UNSUPPORTED_VERSION`).
   */
  aposentada?: boolean;
  /** Cabecalhos a acrescentar na resposta (Deprecation/Sunset/Link). */
  headers: Record<string, string>;
}

export interface VersaoDepreciada {
  sunset: string;
  sucessora: string;
}

/** Relogio injetavel: o teste de sunset nao depende da data de hoje. */
let agora: () => Date = () => new Date();

/** So para teste: fixa o relogio usado na checagem de sunset. */
export function definirRelogio(fn: () => Date): void {
  agora = fn;
}

export function negociarVersao(
  req: Request,
  versoes: readonly string[],
  depreciadas: Record<string, VersaoDepreciada> = {},
): NegociacaoDeVersao {
  const daUrl = new URL(req.url).searchParams.get("v");
  const pedida =
    req.headers.get("x-contract-version")?.trim() || daUrl?.trim() || "";

  // `versoes` chega na ordem do registro (mais nova primeiro) ou, em contrato
  // antigo, como veio; a comparacao textual devolve a mais antiga nos dois casos.
  const maisAntiga = versoes.length ? [...versoes].sort()[0] : VERSAO_PADRAO;

  if (!pedida) {
    // Sem pedido, serve a versao mais antiga aceita: e a unica que todo cliente
    // existente (que nunca pediu nada) sabe ler. O `padrao` do registro continua
    // sendo o que a documentacao anuncia.
    return {
      version: maisAntiga,
      aceita: true,
      headers: {},
    };
  }

  // `?v=2` e `?v=v2` sao a mesma versao: a politica documenta as duas grafias e o
  // parceiro que segue o documento nao pode ser recusado.
  const alvo = versoes.includes(pedida)
    ? pedida
    : versoes.find((v) => v === `v${pedida}` || v.slice(1) === pedida);
  // Pedido inexistente ou grafia alternativa (`?v=2`): devolve o pedido como veio
  // para o recusado citar o que o parceiro mandou, mas a recusa so vale para o
  // que nao existe. A grafia curta de uma versao aceita e aceita.
  if (!alvo) return { version: pedida, aceita: false, headers: {} };
  if (!versoes.includes(pedida)) return { version: alvo, aceita: true, headers: {} };

  const depreciada = depreciadas[pedida];
  if (!depreciada) return { version: pedida, aceita: true, headers: {} };

  const headers = {
    Deprecation: "true",
    Sunset: depreciada.sunset,
    Link: `<${depreciada.sucessora}>; rel="successor-version"`,
  };

  // Sunset ja passou: recusa com 410 e manda o cliente para a sucessora. Sem
  // isto a versao morria com 200 e o evento sumia sem ninguem perceber.
  const aposentada = new Date(depreciada.sunset).getTime() <= agora().getTime();
  return { version: pedida, aceita: !aposentada, aposentada, headers };
}
