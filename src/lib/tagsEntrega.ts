/**
 * Etiquetas operacionais de `entregas.tags`. A coluna existe desde a criacao da
 * tabela e os badges ja eram renderizados na fila de despachos
 * (`src/pages/Despachos.tsx`), mas nenhuma tela escrevia: a lista chegava
 * sempre vazia. Aqui ficam o vocabulario e as regras de edicao, para a tela nao
 * inventar etiqueta nova a cada clique.
 */
export const TAGS_ENTREGA = [
  "frágil",
  "urgente",
  "agendado",
  "refrigerado",
  "volume grande",
  "reentrega",
] as const;

export type TagEntrega = (typeof TAGS_ENTREGA)[number];

/** Limpa o que veio do banco: sem espaco sobrando, sem vazio e sem repetido. */
export function normalizarTags(
  tags: readonly (string | null | undefined)[] | null | undefined,
): string[] {
  const limpas = (tags ?? [])
    .map((t) => (t ?? "").trim().toLowerCase())
    .filter((t) => t.length > 0);
  return Array.from(new Set(limpas));
}

/**
 * Liga ou desliga uma etiqueta. Etiqueta fora do vocabulario que ja estava na
 * linha e preservada (outro fluxo pode ter gravado), mas nunca e adicionada.
 */
export function alternarTag(
  tags: readonly (string | null | undefined)[] | null | undefined,
  tag: string,
): string[] {
  const alvo = tag.trim().toLowerCase();
  const atuais = normalizarTags(tags);
  if (!alvo) return atuais;
  if (atuais.includes(alvo)) return atuais.filter((t) => t !== alvo);
  if (!TAGS_ENTREGA.includes(alvo as TagEntrega)) return atuais;
  return [...atuais, alvo];
}
