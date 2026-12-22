/** Agrupa itens em linhas de N colunas para listas virtualizadas em grade. */
export function agruparEmLinhas<T>(itens: T[], colunas: number): T[][] {
  if (colunas <= 1) return itens.map((item) => [item]);
  const linhas: T[][] = [];
  for (let i = 0; i < itens.length; i += colunas) {
    linhas.push(itens.slice(i, i + colunas));
  }
  return linhas;
}
