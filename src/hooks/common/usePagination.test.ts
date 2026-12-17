import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePagination } from "./usePagination";

const dados = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i + 1) }));

describe("usePagination", () => {
  it("recorta a primeira página com o tamanho pedido", () => {
    const { result } = renderHook(() =>
      usePagination(dados(25), { initialPageSize: 10 }),
    );
    expect(result.current.paginatedData).toHaveLength(10);
    expect(result.current.paginatedData[0].id).toBe("1");
    expect(result.current.totalPages).toBe(3);
    expect(result.current.totalItems).toBe(25);
    expect(result.current.startIndex).toBe(1);
    expect(result.current.endIndex).toBe(10);
  });

  it("última página devolve só o resto", () => {
    const { result } = renderHook(() =>
      usePagination(dados(25), { initialPageSize: 10 }),
    );
    act(() => result.current.lastPage());
    expect(result.current.currentPage).toBe(3);
    expect(result.current.paginatedData).toHaveLength(5);
    expect(result.current.endIndex).toBe(25);
    expect(result.current.hasNextPage).toBe(false);
  });

  it("não passa dos limites com next/prev", () => {
    const { result } = renderHook(() =>
      usePagination(dados(12), { initialPageSize: 10 }),
    );
    act(() => result.current.prevPage());
    expect(result.current.currentPage).toBe(1);
    act(() => result.current.nextPage());
    act(() => result.current.nextPage());
    expect(result.current.currentPage).toBe(2);
    expect(result.current.hasPrevPage).toBe(true);
  });

  it("setPage fora da faixa é apertado para dentro", () => {
    const { result } = renderHook(() =>
      usePagination(dados(30), { initialPageSize: 10 }),
    );
    act(() => result.current.setPage(99));
    expect(result.current.currentPage).toBe(3);
    act(() => result.current.setPage(-5));
    expect(result.current.currentPage).toBe(1);
  });

  it("mudar o tamanho da página volta para a primeira", () => {
    const { result } = renderHook(() =>
      usePagination(dados(30), { initialPageSize: 10 }),
    );
    act(() => result.current.setPage(3));
    act(() => result.current.setPageSize(5));
    expect(result.current.currentPage).toBe(1);
    expect(result.current.pageSize).toBe(5);
    expect(result.current.totalPages).toBe(6);
  });

  it("lista vazia: nenhuma página, índices em zero", () => {
    const { result } = renderHook(() =>
      usePagination([], { initialPageSize: 10 }),
    );
    expect(result.current.totalPages).toBe(0);
    expect(result.current.paginatedData).toEqual([]);
    expect(result.current.startIndex).toBe(0);
    expect(result.current.endIndex).toBe(0);
    expect(result.current.hasNextPage).toBe(false);
    expect(result.current.hasPrevPage).toBe(false);
  });

  it("página atual é corrigida quando a lista encolhe", () => {
    const { result, rerender } = renderHook(
      ({ n }: { n: number }) =>
        usePagination(dados(n), { initialPageSize: 10 }),
      { initialProps: { n: 30 } },
    );
    act(() => result.current.setPage(3));
    expect(result.current.currentPage).toBe(3);
    rerender({ n: 5 });
    // Sem o ajuste, a tela mostraria vazio numa página que não existe mais.
    expect(result.current.currentPage).toBe(1);
    expect(result.current.paginatedData).toHaveLength(5);
  });
});
