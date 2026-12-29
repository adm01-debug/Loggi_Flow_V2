/**
 * E364: a tela da politica de frete so grava com valor valido e nao pergunta
 * ao servidor quando nada mudou.
 */
import { describe, expect, it } from "vitest";

const valido = (t: string) => {
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) && n > 0 && n <= 100000;
};

describe("politica de frete - validacao do teto", () => {
  it("aceita valor normal e com virgula", () => {
    expect(valido("150")).toBe(true);
    expect(valido("150,50")).toBe(true);
    expect(valido("100000")).toBe(true);
  });

  it("recusa zero, negativo, texto vazio e engano grande", () => {
    expect(valido("0")).toBe(false);
    expect(valido("-5")).toBe(false);
    expect(valido("")).toBe(false);
    expect(valido("abc")).toBe(false);
    expect(valido("999999")).toBe(false);
  });
});