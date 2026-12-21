/**
 * Cadastro dos codigos de erro dos contratos de edge function (etapa 021 do
 * `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`).
 *
 * O status HTTP e o codigo andam juntos: o cliente decide o que fazer pelo
 * `code`, nao pelo texto da mensagem. Codigo novo entra aqui, nunca solto no
 * corpo da resposta.
 */
export const ERROR_CODES = {
  VALIDATION_FAILED: 422,
  INVALID_JSON: 400,
  PAYLOAD_TOO_LARGE: 413,
  METHOD_NOT_ALLOWED: 405,
  UNSUPPORTED_VERSION: 400,
  UNAUTHORIZED: 401,
  /** O recurso do evento existe no payload, mas nao no nosso cadastro (etapa 044). */
  NOT_FOUND: 404,
  /** O evento e valido e enderecado a nos, mas o estado atual nao permite processa-lo. */
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INVALID_SIGNATURE: 401,
  DUPLICATE_EVENT: 200,
  UPSTREAM_ERROR: 502,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

/** Status HTTP canonico de um codigo do catalogo. */
export function statusDoCodigo(code: ErrorCode): number {
  return ERROR_CODES[code];
}
