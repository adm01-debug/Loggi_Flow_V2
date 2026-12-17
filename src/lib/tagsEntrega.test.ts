import { describe, expect, it } from "vitest";
import { TAGS_ENTREGA, alternarTag, normalizarTags } from "./tagsEntrega";

describe("normalizarTags", () => {
  it("limpa nulo, vazio, espaço e repetido", () => {
    expect(normalizarTags(null)).toEqual([]);
    expect(
      normalizarTags([" Urgente ", "urgente", "", null, undefined]),
    ).toEqual(["urgente"]);
  });
});

describe("alternarTag", () => {
  it("liga e desliga etiqueta do vocabulário", () => {
    expect(alternarTag([], "urgente")).toEqual(["urgente"]);
    expect(alternarTag(["urgente"], "urgente")).toEqual([]);
    expect(alternarTag(["urgente"], "frágil")).toEqual(["urgente", "frágil"]);
  });

  it("não cria etiqueta fora do vocabulário", () => {
    expect(alternarTag(["urgente"], "qualquer coisa")).toEqual(["urgente"]);
    expect(alternarTag([], "   ")).toEqual([]);
  });

  it("preserva etiqueta antiga fora do vocabulário já gravada na linha", () => {
    expect(alternarTag(["legado", "urgente"], "urgente")).toEqual(["legado"]);
    expect(alternarTag(["legado"], "frágil")).toEqual(["legado", "frágil"]);
  });

  it("o vocabulário é minúsculo e sem repetição", () => {
    expect(TAGS_ENTREGA).toEqual(TAGS_ENTREGA.map((t) => t.toLowerCase()));
    expect(new Set(TAGS_ENTREGA).size).toBe(TAGS_ENTREGA.length);
  });
});
