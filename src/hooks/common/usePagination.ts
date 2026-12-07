// Paginacao em memoria: recorta um array ja carregado (`data.slice`). Nao busca no servidor — para lista
// longa vinda do banco use `useServerPagination` (./useServerPagination.ts, etapa 202).
import { useState, useMemo } from "react";

interface UsePaginationOptions {
  initialPage?: number;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  /**
   * Etapa 174: pagina e tamanho controlados de fora (a URL). Quando informados,
   * o hook le deles e delega `setPage`/`setPageSize` a estes setters.
   */
  page?: number;
  onPageChange?: (page: number) => void;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
}

export interface UsePaginationReturn<T> {
  // Estado
  currentPage: number;
  pageSize: number;
  totalPages: number;
  totalItems: number;
  
  // Dados paginados
  paginatedData: T[];
  
  // Ações
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  nextPage: () => void;
  prevPage: () => void;
  firstPage: () => void;
  lastPage: () => void;
  
  // Info
  hasNextPage: boolean;
  hasPrevPage: boolean;
  startIndex: number;
  endIndex: number;
  pageSizeOptions: number[];
}

export function usePagination<T>(
  data: T[],
  options: UsePaginationOptions = {}
): UsePaginationReturn<T> {
  const {
    initialPage = 1,
    initialPageSize = 10,
    pageSizeOptions = [5, 10, 20, 50, 100],
    page: pageControlada,
    onPageChange,
    pageSize: tamanhoControlado,
    onPageSizeChange,
  } = options;

  const [paginaInterna, setCurrentPageInterno] = useState(initialPage);
  const [tamanhoInterno, setPageSizeInterno] = useState(initialPageSize);

  const currentPage = pageControlada ?? paginaInterna;
  const pageSize = tamanhoControlado ?? tamanhoInterno;

  const setCurrentPage = (page: number) => {
    if (pageControlada !== undefined) onPageChange?.(page);
    else setCurrentPageInterno(page);
  };
  const setPageSizeState = (size: number) => {
    if (tamanhoControlado !== undefined) onPageSizeChange?.(size);
    else setPageSizeInterno(size);
  };

  const totalItems = data.length;
  const totalPages = Math.ceil(totalItems / pageSize);

  // Ajustar página se necessário
  const adjustedPage = Math.min(currentPage, Math.max(1, totalPages));

  const paginatedData = useMemo(() => {
    const startIndex = (adjustedPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return data.slice(startIndex, endIndex);
  }, [data, adjustedPage, pageSize]);

  const startIndex = (adjustedPage - 1) * pageSize + 1;
  const endIndex = Math.min(adjustedPage * pageSize, totalItems);

  const setPage = (page: number) => {
    const newPage = Math.max(1, Math.min(page, totalPages));
    setCurrentPage(newPage);
  };

  const setPageSize = (size: number) => {
    setPageSizeState(size);
    // Reset para a primeira pagina. Em modo controlado quem escreve a URL grava
    // tamanho e pagina numa chamada so: duas escritas no mesmo clique se
    // desfazem (ver etapa 171 do plano).
    if (tamanhoControlado === undefined) setCurrentPageInterno(1);
  };

  const nextPage = () => setPage(currentPage + 1);
  const prevPage = () => setPage(currentPage - 1);
  const firstPage = () => setPage(1);
  const lastPage = () => setPage(totalPages);

  return {
    currentPage: adjustedPage,
    pageSize,
    totalPages,
    totalItems,
    paginatedData,
    setPage,
    setPageSize,
    nextPage,
    prevPage,
    firstPage,
    lastPage,
    hasNextPage: adjustedPage < totalPages,
    hasPrevPage: adjustedPage > 1,
    startIndex: totalItems > 0 ? startIndex : 0,
    endIndex,
    pageSizeOptions,
  };
}

export default usePagination;
