import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useFilters, type FilterConfig } from "./useFilters";
import { useUrlState } from "./useUrlState";

/**
 * Etapa 171 do plano de UX: os filtros de busca e status moram na URL.
 *
 * Mesma superficie de `useFilters` (`setSearch`, `setStatus`, `clearFilters`) —
 * quem ja chamava nao muda. Assim o operador manda "a fila de hoje filtrada"
 * por link e o Voltar do navegador desfaz o filtro.
 *
 * A busca grava com `replace` (cada tecla nao pode virar um registro do
 * historico); status e limpeza usam `push`. Ver etapa 169 para a regra.
 */
export function useFiltersNaUrl<T extends object>(
  data: T[],
  config: FilterConfig<T>,
  opcoes: { chaveBusca?: string; chaveStatus?: string } = {},
) {
  const chaveBusca = opcoes.chaveBusca ?? "q";
  const chaveStatus = opcoes.chaveStatus ?? "status";

  const [buscaDaUrl, gravarBusca] = useUrlState(chaveBusca, "", {
    modo: "replace",
  });
  const [statusDaUrl, gravarStatus] = useUrlState(chaveStatus, "all");
  const [, setSearchParams] = useSearchParams();

  // Identidade estavel: o `useFilters` memoiza o estado efetivo por este
  // objeto; um literal novo a cada render recalcularia a filtragem sempre.
  const inicial = useMemo(
    () => ({ search: buscaDaUrl, status: statusDaUrl }),
    [buscaDaUrl, statusDaUrl],
  );
  const base = useFilters(data, config, inicial);
  // Setters do `useFilters` sao estaveis; o objeto devolvido nao e, entao as
  // dependencias sao os setters soltos e nao o `base`.
  const {
    setSearch: setBuscaBase,
    setStatus: setStatusBase,
    clearFilters: limparBase,
  } = base;

  const setSearch = useCallback(
    (valor: string) => {
      setBuscaBase(valor);
      gravarBusca(valor.trim() === "" ? null : valor);
    },
    [setBuscaBase, gravarBusca],
  );

  const setStatus = useCallback(
    (valor: string) => {
      setStatusBase(valor);
      gravarStatus(valor);
    },
    [setStatusBase, gravarStatus],
  );

  const clearFilters = useCallback(() => {
    limparBase();
    // Uma gravacao so: duas chamadas no mesmo clique partem do mesmo snapshot do
    // roteador e a segunda desfaz a primeira.
    setSearchParams(
      (anterior) => {
        const params = new URLSearchParams(anterior);
        params.delete(chaveBusca);
        params.delete(chaveStatus);
        return params;
      },
      { replace: false },
    );
  }, [limparBase, chaveBusca, chaveStatus, setSearchParams]);

  return { ...base, setSearch, setStatus, clearFilters };
}

export default useFiltersNaUrl;
