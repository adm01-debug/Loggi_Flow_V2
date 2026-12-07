import { usePagination, type UsePaginationReturn } from "./usePagination";
import { useUrlState } from "./useUrlState";

export interface PaginacaoNaUrlOptions {
  initialPageSize?: number;
  pageSizeOptions?: number[];
  /** Nome do parametro da pagina. Padrao: `pagina`. */
  chavePagina?: string;
  /** Nome do parametro do tamanho da pagina. Padrao: `tamanho`. */
  chaveTamanho?: string;
}

/**
 * Etapa 174 do plano de UX: paginacao que mora no endereco.
 *
 * Mesma superficie do `usePagination`, com `pagina` e `tamanho` na URL. Link
 * colado abre na mesma pagina e o Voltar do navegador desfaz a troca de
 * pagina. Valor igual ao padrao sai do endereco (regra da etapa 169), entao a
 * primeira pagina em tamanho padrao e o caminho puro.
 *
 * Valor invalido (link editado a mao, `pagina=abc`, tamanho fora da lista) cai
 * no padrao em vez de deixar a lista vazia.
 */
export function usePaginacaoNaUrl<T>(
  data: T[],
  opcoes: PaginacaoNaUrlOptions = {},
): UsePaginationReturn<T> {
  const {
    initialPageSize = 10,
    pageSizeOptions = [5, 10, 20, 50, 100],
    chavePagina = "pagina",
    chaveTamanho = "tamanho",
  } = opcoes;

  const [pagina, , gravar] = useUrlState(chavePagina, "1");
  const [tamanho] = useUrlState(chaveTamanho, String(initialPageSize));

  const numeroPagina = Number.parseInt(pagina, 10);
  const numeroTamanho = Number.parseInt(tamanho, 10);

  return usePagination(data, {
    initialPageSize,
    pageSizeOptions,
    page: Number.isInteger(numeroPagina) && numeroPagina > 0 ? numeroPagina : 1,
    onPageChange: (proximaPagina) => {
      gravar({ [chavePagina]: proximaPagina === 1 ? "" : proximaPagina });
    },
    pageSize: pageSizeOptions.includes(numeroTamanho)
      ? numeroTamanho
      : initialPageSize,
    onPageSizeChange: (novoTamanho) => {
      // Tamanho e pagina numa unica escrita: trocar o tamanho volta para a
      // primeira pagina (etapa 171 — duas escritas no mesmo clique se desfazem).
      gravar({
        [chaveTamanho]: novoTamanho === initialPageSize ? "" : novoTamanho,
        [chavePagina]: "",
      });
    },
  });
}

export default usePaginacaoNaUrl;
