import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useSorting } from "./useSorting";

const dados = [
  {
    nome: "Carlos",
    valor: 30,
    data: "2026-03-01",
    nulo: null as string | null,
  },
  { nome: "ana", valor: 200, data: "2026-01-15", nulo: "x" },
  { nome: "Bruno", valor: 100, data: "2026-02-20", nulo: null },
];

describe("useSorting", () => {
  it("sem ordenação devolve a lista original", () => {
    const { result } = renderHook(() => useSorting(dados));
    expect(result.current.sortedData).toEqual(dados);
    expect(result.current.sortState).toEqual({ key: null, direction: null });
  });

  it("toggleSort cicla asc → desc → sem ordenação", () => {
    const { result } = renderHook(() => useSorting(dados));
    act(() => result.current.toggleSort("valor"));
    expect(result.current.getSortDirection("valor")).toBe("asc");
    expect(result.current.sortedData.map((d) => d.valor)).toEqual([
      30, 100, 200,
    ]);

    act(() => result.current.toggleSort("valor"));
    expect(result.current.getSortDirection("valor")).toBe("desc");
    expect(result.current.sortedData.map((d) => d.valor)).toEqual([
      200, 100, 30,
    ]);

    act(() => result.current.toggleSort("valor"));
    expect(result.current.sortState).toEqual({ key: null, direction: null });
    expect(result.current.sortedData).toEqual(dados);
  });

  it("trocar de coluna começa em asc", () => {
    const { result } = renderHook(() => useSorting(dados));
    act(() => result.current.toggleSort("valor"));
    act(() => result.current.toggleSort("valor"));
    act(() => result.current.toggleSort("nome"));
    expect(result.current.getSortDirection("nome")).toBe("asc");
    expect(result.current.getSortDirection("valor")).toBeNull();
  });

  it("texto ordena sem diferenciar maiúscula (ana antes de Bruno)", () => {
    const { result } = renderHook(() => useSorting(dados));
    act(() => result.current.setSort("nome", "asc"));
    expect(result.current.sortedData.map((d) => d.nome)).toEqual([
      "ana",
      "Bruno",
      "Carlos",
    ]);
  });

  it("data em texto ISO ordena como data", () => {
    const { result } = renderHook(() => useSorting(dados));
    act(() => result.current.setSort("data", "asc"));
    expect(result.current.sortedData.map((d) => d.data)).toEqual([
      "2026-01-15",
      "2026-02-20",
      "2026-03-01",
    ]);
  });

  it("nulo vai para o fim em asc e para o começo em desc", () => {
    const { result } = renderHook(() => useSorting(dados));
    act(() => result.current.setSort("nulo", "asc"));
    expect(result.current.sortedData[0].nulo).toBe("x");
    act(() => result.current.setSort("nulo", "desc"));
    expect(result.current.sortedData[2].nulo).toBe("x");
  });

  it("clearSort volta à lista original e não muta a entrada", () => {
    const original = [...dados];
    const { result } = renderHook(() => useSorting(dados));
    act(() => result.current.setSort("valor", "desc"));
    act(() => result.current.clearSort());
    expect(result.current.sortedData).toEqual(original);
    expect(dados).toEqual(original);
  });

  it("defaultKey/defaultDirection já vêm aplicados", () => {
    const { result } = renderHook(() =>
      useSorting(dados, { defaultKey: "valor", defaultDirection: "desc" }),
    );
    expect(result.current.sortedData.map((d) => d.valor)).toEqual([
      200, 100, 30,
    ]);
  });
});
