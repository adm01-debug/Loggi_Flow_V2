/**
 * Utilitários de CORS compartilhados pelas edge functions.
 *
 * `ALLOWED_ORIGINS` aceita uma lista separada por vírgula. Quando a origem da
 * requisição estiver na lista, ela é ecoada (permitindo credenciais). Fora da
 * lista — e sem `ALLOWED_ORIGINS` configurada — nenhum `Access-Control-Allow-
 * Origin` é emitido: falha fechada, em vez do antigo padrão `*`. Não afeta
 * chamadas servidor-a-servidor nem cron (o navegador é quem aplica CORS).
 */

import { REQUEST_ID_HEADER, registrarRequestId } from "./requestId.ts";

const BASE_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-request-id",
  // Sem o `Expose-Headers` o navegador recebe o `x-request-id` mas proíbe o
  // front de lê-lo: o id não aparece para quem está diagnosticando.
  "Access-Control-Expose-Headers": REQUEST_ID_HEADER,
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

/**
 * Origens liberadas por `ALLOWED_ORIGINS`. Exportada porque não serve só para
 * CORS: `send-password-reset` monta o link do e-mail a partir do `Origin` da
 * requisição e precisa da mesma lista (etapa 066).
 */
export function allowedOrigins(): string[] {
  // Acesso via globalThis para o módulo continuar checável pelo tsc do front:
  // contratos puros (ex.: freight-quote-for-gifts) o importam e rodam no vitest.
  const env = (globalThis as { Deno?: { env?: { get(chave: string): string | undefined } } }).Deno?.env;
  return (env?.get("ALLOWED_ORIGINS") || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

/**
 * Headers CORS estáticos, para as funções que não têm acesso ao `Request`.
 *
 * Sem `req` não dá para conferir a origem, então o header só sai quando a
 * lista libera tudo (`*`). Prefira `getCorsHeaders(req)`: o estático devolve
 * a mesma origem para todo mundo e, com credenciais, é o navegador quem
 * bloqueia — mas é melhor não anunciar a origem do app a quem não pediu.
 */
export function corsHeadersEstaticos(
  list: string[] = allowedOrigins(),
): Record<string, string> {
  return {
    ...BASE_HEADERS,
    ...(list.includes("*") ? { "Access-Control-Allow-Origin": "*" } : {}),
  };
}

export const corsHeaders: Record<string, string> = corsHeadersEstaticos();

/**
 * Headers CORS resolvidos a partir da origem da requisição.
 *
 * Com `req`, devolve também o `x-request-id` desta requisição (o recebido do
 * cliente ou um gerado aqui) e o registra para o logger — é o ponto por onde
 * toda função já passa, então a correlação não exige mudança função por função.
 */
export function getCorsHeaders(req?: Request): Record<string, string> {
  const list = allowedOrigins();
  const origin = req?.headers.get("origin") || "";
  const correlacao: Record<string, string> = req
    ? { [REQUEST_ID_HEADER]: registrarRequestId(req) }
    : {};

  if (list.includes("*")) {
    return {
      ...BASE_HEADERS,
      ...correlacao,
      "Access-Control-Allow-Origin": "*",
    };
  }
  if (origin && list.includes(origin)) {
    return {
      ...BASE_HEADERS,
      ...correlacao,
      "Access-Control-Allow-Origin": origin,
      Vary: "Origin",
    };
  }
  // Origem fora da lista: devolve os headers base para o preflight não falhar
  // por falta de método/header permitido, mas **sem** `Allow-Origin`. O
  // navegador bloqueia a resposta e a origem do app não é anunciada a sites
  // terceiros (antes o `list[0]` era ecoado para qualquer um).
  return {
    ...BASE_HEADERS,
    ...correlacao,
    Vary: "Origin",
  };
}

/**
 * Sobrecarga 1: `corsResponse(req)` → preflight OPTIONS 204.
 * Sobrecarga 2: `corsResponse(payload, extraHeaders?)` → JSON 200 com CORS.
 */
export function corsResponse(req: Request): Response;
export function corsResponse(
  payload: unknown,
  extraHeaders?: Record<string, string>,
): Response;
export function corsResponse(
  reqOrPayload: Request | unknown,
  extraHeaders: Record<string, string> = {},
): Response {
  if (reqOrPayload instanceof Request) {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(reqOrPayload),
    });
  }
  return new Response(JSON.stringify(reqOrPayload), {
    status: 200,
    headers: {
      ...getCorsHeaders(),
      "Content-Type": "application/json",
      ...extraHeaders,
    },
  });
}
