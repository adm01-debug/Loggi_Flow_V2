/**
 * Etapa 116: ajusta a contagem em cache ("N nao lidas de X") na hora do clique.
 * A chave `["notifications","stats",userId]` guarda `{ total, unread }`; qualquer
 * outra chave do grupo e ignorada.
 */
export function ajustarContagem(dados: unknown, operacao: "lida"): unknown {
  if (!dados || typeof dados !== "object") return dados;
  const alvo = dados as { total?: unknown; unread?: unknown; data?: unknown };
  if (typeof alvo.total !== "number" || typeof alvo.unread !== "number" || "data" in alvo) {
    return dados;
  }
  if (operacao !== "lida") return dados;
  return { ...alvo, unread: Math.max(0, alvo.unread - 1) };
}
