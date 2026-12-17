/**
 * Harness de invocacao (etapa 085): chama o `handler` exportado de uma edge
 * function dentro do processo, sem rede e sem Supabase. O que sai dele e o que
 * o cliente HTTP veria — status, cabecalhos e corpo JSON — para as assercoes
 * falarem do contrato, nao do ambiente.
 */

export type Handler = (
  req: Request,
  info?: unknown,
) => Promise<Response>;

export interface Invocacao {
  method?: string;
  /** Objeto vira JSON; string passa crua (para testar JSON invalido). */
  body?: unknown;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  /** Sem corpo nenhum no request. */
  semCorpo?: boolean;
}

export interface Resposta {
  status: number;
  headers: Headers;
  json: unknown;
  texto: string;
}

const BASE = "https://teste.local";

export async function invoke(
  handler: Handler,
  inv: Invocacao = {},
): Promise<Resposta> {
  const metodo = (inv.method ?? "POST").toUpperCase();
  const url = new URL(BASE + "/");
  for (const [k, v] of Object.entries(inv.query ?? {})) {
    url.searchParams.set(k, v);
  }

  const headers = new Map<string, string>(
    Object.entries(inv.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
  );

  let corpo: string | undefined;
  if (!inv.semCorpo && inv.body !== undefined) {
    if (typeof inv.body === "string") {
      corpo = inv.body;
      if (!headers.has("content-type")) {
        // JSON invalido de proposito: o `content-type` continua JSON.
        headers.set("content-type", "application/json");
      }
    } else {
      corpo = JSON.stringify(inv.body);
      if (!headers.has("content-type")) {
        headers.set("content-type", "application/json");
      }
    }
  }

  const req = new Request(url, {
    method: corpo === undefined || metodo === "GET" || metodo === "HEAD"
      ? metodo
      : metodo,
    headers: Object.fromEntries(headers),
    body: metodo === "GET" || metodo === "HEAD" ? undefined : corpo,
  });

  const res = await handler(req, {
    remoteAddr: { hostname: "127.0.0.1", port: 1234, transport: "tcp" },
  });
  const texto = await res.clone().text();
  let json: unknown = null;
  try {
    json = texto ? JSON.parse(texto) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, texto };
}
