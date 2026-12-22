import { describe, expect, it } from "vitest";
import { agruparEmLinhas } from "./agruparEmLinhas";

describe("agruparEmLinhas", () => {
  it("agrupa os itens em linhas de N colunas", () => {
    expect(agruparEmLinhas([1, 2, 3, 4, 5], 3)).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
  });

  it("com uma coluna devolve uma linha por item", () => {
    expect(agruparEmLinhas([1, 2], 1)).toEqual([[1], [2]]);
  });

  it("lista vazia devolve nenhuma linha", () => {
    expect(agruparEmLinhas([], 3)).toEqual([]);
  });
});
