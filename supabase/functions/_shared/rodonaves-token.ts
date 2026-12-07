/**
 * Politica de validade do token OAuth da Rodonaves.
 *
 * A RTE emite token com 300 min de vida. O gateway guarda o token em cache
 * compartilhado (Redis) por 4h50 — antes era so memoria do isolate, entao cada
 * instancia nova pedia um `/token` e o parceiro via login repetido. Renova
 * sempre com folga para nao correr risco de expirar no meio da chamada.
 */

/** 4h50 = 300 min menos 10 min de folga. */
export const TOKEN_TTL_SECONDS = 17_400;

/** Chave do token por gateway no cache compartilhado. */
export function chaveTokenGateway(gateway: string): string {
  const host = gateway.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return `rte:token:${host}`;
}

/**
 * `true` quando o token em cache ainda serve. A folga evita usar um token que
 * expira durante a requisicao.
 */
export function validadeDoToken(
  expiraEmMs: number,
  agoraMs: number = Date.now(),
  folgaMs: number = 600_000,
): boolean {
  return Number.isFinite(expiraEmMs) && expiraEmMs - folgaMs > agoraMs;
}
