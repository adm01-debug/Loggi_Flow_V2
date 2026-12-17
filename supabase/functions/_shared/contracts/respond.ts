/**
 * Resposta de sucesso e de erro no mesmo lugar (etapa 023).
 *
 * `ok` acrescenta `version` e `requestId` ao corpo e usa o CORS unico de
 * `_shared/cors.ts` — nenhuma edge monta `Access-Control-*` na mao.
 * `fail` respeita o status do codigo (422 para validacao, 413 para corpo
 * grande, e assim por diante) e devolve o envelope de `errors.ts`.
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
  // Etapa 029: sem `Retry-After` o 429 obriga o cliente a chutar quando voltar.
  // O valor vem do rate limiter, nao do handler.
  const segundos = (erro as { retryAfter?: unknown }).retryAfter;
  const retryAfter =
    typeof segundos === "number" && Number.isFinite(segundos) && segundos > 0
      ? { "Retry-After": String(Math.ceil(segundos)) }
      : {};
  return comCorpo(
    corpo,
    statusForcado ?? statusDoCodigo(code),
    req,
    { ...ctx, headers: { ...ctx.headers, ...retryAfter } },
  );
}
