import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useSelection } from "./useSelection";

const itens = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("useSelection", () => {
  it("começa sem nada selecionado", () => {
    const { result } = renderHook(() => useSelection(itens));
    expect(result.current.selectedIds).toEqual([]);
    expect(result.current.isAllSelected).toBe(false);
    expect(result.current.isPartialSelected).toBe(false);
  });

  it("toggle adiciona e remove", () => {
    const { result } = renderHook(() => useSelection(itens));
    act(() => result.current.toggle("b"));
    expect(result.current.isSelected("b")).toBe(true);
    expect(result.current.isPartialSelected).toBe(true);
    act(() => result.current.toggle("b"));
    expect(result.current.isSelected("b")).toBe(false);
    expect(result.current.selectedIds).toEqual([]);
  });

  it("selectAll marca todos e isAllSelected vira true", () => {
    const { result } = renderHook(() => useSelection(itens));
    act(() => result.current.selectAll());
    expect(result.current.selectedIds).toEqual(["a", "b", "c"]);
    expect(result.current.isAllSelected).toBe(true);
    expect(result.current.isPartialSelected).toBe(false);
  });

  it("clearSelection limpa", () => {
    const { result } = renderHook(() => useSelection(itens));
    act(() => result.current.selectAll());
    act(() => result.current.clearSelection());
    expect(result.current.selectedIds).toEqual([]);
  });

  it("lista vazia não conta como 'todos selecionados'", () => {
    const { result } = renderHook(() => useSelection([] as { id: string }[]));
    act(() => result.current.selectAll());
    expect(result.current.isAllSelected).toBe(false);
  });

  it("seleção sobrevive à troca da lista (ids que saíram continuam marcados)", () => {
    const { result, rerender } = renderHook(
      ({ list }: { list: { id: string }[] }) => useSelection(list),
      { initialProps: { list: itens } },
    );
    act(() => result.current.toggle("c"));
    rerender({ list: [{ id: "a" }, { id: "b" }] });
    // Contrato atual: o hook não limpa sozinho. Documentado para quem for
    // mandar ação em lote — filtre pelos ids ainda visíveis.
    expect(result.current.selectedIds).toEqual(["c"]);
    expect(result.current.isAllSelected).toBe(false);
  });
});
