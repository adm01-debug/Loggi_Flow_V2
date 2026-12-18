/**
 * Resposta de sucesso e de erro no mesmo lugar (etapa 023).
 *
 * `ok` acrescenta `version` e `requestId` ao corpo e usa o CORS unico de
 * `_shared/cors.ts` — nenhuma edge monta `Access-Control-*` na mao.
 * `fail` respeita o status do codigo (422 para validacao, 413 para corpo
 * grande, e assim por diante) e devolve o envelope de `errors.ts`. Quando o
 * erro traz `retryAfter` (limite de taxa), o cabecalho `Retry-After` vai junto
 * — sem ele o cliente so pode chutar quando tentar de novo (etapa 029).
 */
import { getCorsHeaders } from "../cors.ts";
import { REQUEST_ID_HEADER } from "../requestId.ts";
import {
  ContractFailure,
  erroDeContrato,
  type ContractError,
} from "./errors.ts";
import { statusDoCodigo, type ErrorCode } from "./errorCodes.ts";

export interface ContextoDeResposta {
  version: string;
  requestId: string | null;
  headers?: Record<string, string>;
}

function comCorpo(
  corpo: unknown,
  status: number,
  req: Request,
  ctx: ContextoDeResposta,
): Response {
  const headers: Record<string, string> = {
    ...getCorsHeaders(req),
    "Content-Type": "application/json; charset=utf-8",
    "X-Contract-Version": ctx.version,
    ...(ctx.requestId ? { [REQUEST_ID_HEADER]: ctx.requestId } : {}),
    ...(ctx.headers ?? {}),
  };
  return new Response(JSON.stringify(corpo), { status, headers });
}

/** Resposta 200 com envelope `{ data, version, requestId }`. */
export function ok(
  data: unknown,
  req: Request,
  ctx: ContextoDeResposta,
  status = 200,
): Response {
  return comCorpo(
    { data, version: ctx.version, requestId: ctx.requestId },
    status,
    req,
    ctx,
  );
}

/** Resposta de erro no envelope unico, com o status do codigo. */
export function fail(
  erro: ContractError | ContractFailure,
  req: Request,
  ctx: ContextoDeResposta,
  statusForcado?: number,
): Response {
  const code: ErrorCode = erro.code;
  const corpo = erroDeContrato(
    code,
    erro.message,
    { version: ctx.version, requestId: ctx.requestId },
    erro.fields,
  );
  const retryAfter = (erro as { retryAfter?: unknown }).retryAfter;
  const cabeRetry = typeof retryAfter === "number" && Number.isFinite(retryAfter) &&
      retryAfter >= 0;
  const contexto: ContextoDeResposta = cabeRetry
    ? {
      ...ctx,
      headers: { ...(ctx.headers ?? {}), "Retry-After": String(retryAfter) },
    }
    : ctx;
  return comCorpo(
    corpo,
    statusForcado ?? statusDoCodigo(code),
    req,
    contexto,
  );
}
