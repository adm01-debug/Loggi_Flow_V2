import {
  useSorting,
  type SortDirection,
  type SortState,
  type UseSortingReturn,
} from "./useSorting";
import { useUrlState } from "./useUrlState";

export interface OrdenacaoNaUrlOptions<T> {
  defaultKey?: keyof T;
  defaultDirection?: SortDirection;
  /** Nome do parametro da ordem. Padrao: `ordem` (`campo:asc`). */
  chave?: string;
}

/**
 * Etapa 174 do plano de UX: ordenacao que mora no endereco.
 *
 * Mesma superficie do `useSorting`, com a ordem na URL no formato
 * `ordem=campo:asc`. Link colado abre a lista ordenada do mesmo jeito e o
 * Voltar desfaz o clique no cabecalho. A ordem igual ao padrao sai do
 * endereco.
 *
 * Chave que nao existe nas linhas (link editado a mao) e ignorada e a lista
 * volta ao padrao — ordenar por coluna inexistente nao muda a ordem e daria a
 * impressao de lista travada.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- mesma constraint do useSorting
export function useOrdenacaoNaUrl<T extends Record<string, any>>(
  data: T[],
  opcoes: OrdenacaoNaUrlOptions<T> = {},
): UseSortingReturn<T> {
  const { defaultKey = null, defaultDirection = null, chave = "ordem" } = opcoes;
  const [ordem, gravar] = useUrlState(chave, "");

  const padrao: SortState<T> = { key: defaultKey, direction: defaultDirection };
  const lida = lerOrdem<T>(ordem, data, padrao);

  return useSorting(data, {
    defaultKey: defaultKey ?? undefined,
    defaultDirection,
    sort: lida,
    onSortChange: (estado) => {
      gravar(
        estado.key !== null && estado.direction !== null
          ? `${String(estado.key)}:${estado.direction}`
          : "",
      );
    },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- mesma constraint do useSorting
function lerOrdem<T extends Record<string, any>>(
  ordem: string,
  data: T[],
  padrao: SortState<T>,
): SortState<T> {
  if (!ordem) return padrao;

  const [campo, direcao, ...resto] = ordem.split(":");
  if (resto.length > 0) return padrao;
  if (direcao !== "asc" && direcao !== "desc") return padrao;
  if (!campo) return padrao;
  if (data.length > 0 && !(campo in data[0])) return padrao;

  return { key: campo as keyof T, direction: direcao };
}

export default useOrdenacaoNaUrl;
