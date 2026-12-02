import { describe, expect, it } from "vitest";

import { isValidEmail, validateCNPJDigits } from "./validations";

/** Regex anterior, mantida so para provar equivalencia de comportamento. */
// eslint-disable-next-line sonarjs/super-linear-regex -- e exatamente o defeito sob teste
const REGEX_ANTIGA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

describe("isValidEmail", () => {
  it("mantem o veredito da implementacao anterior", () => {
    const casos = [
      "ti@promobrindes.com.br",
      "a@b.co",
      "sem-arroba.com",
      "dois@@arrobas.com",
      "@semlocal.com",
      "semdominio@",
      "sem@ponto",
      "ponto@no.fim.",
      "ponto@.inicio",
      "com espaco@dominio.com",
    ];

    for (const caso of casos) {
      expect(isValidEmail(caso), caso).toBe(REGEX_ANTIGA.test(caso.trim()));
    }
  });

  it("trata vazio como valido (campo opcional)", () => {
    expect(isValidEmail("")).toBe(true);
    expect(isValidEmail("   ")).toBe(true);
  });

  it("responde de imediato a entrada patologica que travava a regex", () => {
    const patologico = `${"a".repeat(50_000)}@${"b".repeat(50_000)}`;
    const inicio = performance.now();
    expect(isValidEmail(patologico)).toBe(false);
    expect(performance.now() - inicio).toBeLessThan(500);
  });
});
// Ficha 01-10: `validateCNPJDigits` é o guarda do cadastro de transportadora e
// de cliente e não tinha nenhum teste. CNPJs usados aqui são de exemplo público
// (Banco do Brasil e Petrobras), não dado de cliente.
describe("validateCNPJDigits", () => {
  it("aceita CNPJ real com e sem máscara", () => {
    expect(validateCNPJDigits("00000000000191")).toBe(true);
    expect(validateCNPJDigits("00.000.000/0001-91")).toBe(true);
    expect(validateCNPJDigits("33000167000101")).toBe(true);
  });

  it("recusa quando o primeiro dígito verificador está errado", () => {
    expect(validateCNPJDigits("00000000000101")).toBe(false);
  });

  it("recusa quando o segundo dígito verificador está errado", () => {
    expect(validateCNPJDigits("00000000000190")).toBe(false);
  });

  it("recusa tamanho diferente de 14 dígitos", () => {
    expect(validateCNPJDigits("")).toBe(false);
    expect(validateCNPJDigits("0000000000019")).toBe(false);
    expect(validateCNPJDigits("000000000001911")).toBe(false);
  });

  it("recusa os repetidos, que passam na conta dos dígitos", () => {
    // 11111111111111 fecha a matemática dos verificadores; sem o guarda de
    // padrão repetido, o cadastro aceitaria.
    for (const d of "0123456789") {
      expect(validateCNPJDigits(d.repeat(14)), d).toBe(false);
    }
  });

  it("ignora qualquer pontuação, não só a máscara canônica", () => {
    expect(validateCNPJDigits("00 000 000 / 0001 - 91")).toBe(true);
  });
});
