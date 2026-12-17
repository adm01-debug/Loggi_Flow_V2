/**
 * Correlação de requisição (`x-request-id`) do lado do navegador.
 *
 * Um id por chamada de edge function, enviado no header e devolvido na resposta
 * (a edge function o repete em toda linha de log). É o que liga a reclamação de
 * um usuário à execução que falhou.
 */

export const REQUEST_ID_HEADER = "x-request-id";

/** Só as chamadas de edge function levam o header — ver `criarFetchComRequestId`. */
const CAMINHO_EDGE_FUNCTION = "/functions/v1/";

/** Id novo por chamada. `randomUUID` exige contexto seguro; o resto é reserva. */
export function gerarRequestId(): string {
  const api = globalThis.crypto;
  if (typeof api?.randomUUID === "function") return api.randomUUID();
  if (typeof api?.getRandomValues === "function") {
    const bytes = api.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 12)}`;
}

function urlDaChamada(entrada: RequestInfo | URL): string {
  if (typeof entrada === "string") return entrada;
  if (entrada instanceof URL) return entrada.href;
  return entrada.url;
}

export function ehChamadaDeEdgeFunction(entrada: RequestInfo | URL): boolean {
  return urlDaChamada(entrada).includes(CAMINHO_EDGE_FUNCTION);
}

/**
 * Envolve um `fetch` para que toda chamada a `/functions/v1/*` leve um
 * `x-request-id` novo.
 *
 * O recorte por URL é o ponto do desenho (P18): header global entraria também
 * nas chamadas REST/PostgREST, cujo CORS não aceita `x-request-id` — e aí toda
 * consulta do app quebraria. Aqui só a edge function recebe o header, e o CORS
 * compartilhado das funções já o permite e o expõe de volta.
 */
export function criarFetchComRequestId(fetchBase: typeof fetch): typeof fetch {
  return (entrada, init) => {
    if (!ehChamadaDeEdgeFunction(entrada)) return fetchBase(entrada, init);

    const origem =
      init?.headers ??
      (entrada instanceof Request ? entrada.headers : undefined);
    const headers = new Headers(origem);
    if (!headers.has(REQUEST_ID_HEADER))
      headers.set(REQUEST_ID_HEADER, gerarRequestId());

    return fetchBase(entrada, { ...init, headers });
  };
}
