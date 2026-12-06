const RECENT_KEY_PREFIX = "recent-pages";

/**
 * Etapa 050: o historico e por usuario. Antes a chave era unica
 * ("recent-pages") e sobrevivia ao signOut, entao o proximo usuario herdava a
 * navegacao de quem saiu.
 */
export function recentPagesStorageKey(userId?: string | null): string {
  return userId ? `${RECENT_KEY_PREFIX}:${userId}` : RECENT_KEY_PREFIX;
}
