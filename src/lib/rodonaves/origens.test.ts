import { beforeEach, describe, expect, it } from "vitest";
import {
  CHAVE_ORIGEM_PADRAO,
  CHAVE_ORIGENS,
  definirOrigemPadrao,
  lerOrigens,
  origemCompleta,
  origemPadrao,
  origemPorId,
  salvarOrigem,
} from "./origens";

beforeEach(() => {
  localStorage.clear();
});

describe("origens de frete", () => {
  it("declara São Paulo (207) e Goiás sem CEP/CNPJ até serem configurados", () => {
    const origens = lerOrigens();

    expect(origens.map((o) => o.id)).toEqual(["207", "goias"]);
    expect(origens.every((o) => !origemCompleta(o))).toBe(true);
  });

  it("exige CEP de 8 dígitos e CNPJ de 14 para considerar a origem completa", () => {
    expect(origemCompleta({ id: "x", nome: "x", cep: "01310-100", cnpj: "12.345.678/0001-90" })).toBe(true);
    expect(origemCompleta({ id: "x", nome: "x", cep: "01310-100", cnpj: "" })).toBe(false);
    expect(origemCompleta({ id: "x", nome: "x", cep: "123", cnpj: "12.345.678/0001-90" })).toBe(false);
  });

  it("guarda apenas dígitos ao salvar a origem", () => {
    salvarOrigem("goias", { cep: "74.000-000", cnpj: "12.345.678/0001-90" });

    const goias = origemPorId("goias");

    expect(goias?.cep).toBe("74000000");
    expect(goias?.cnpj).toBe("12345678000190");
    expect(localStorage.getItem(CHAVE_ORIGENS)).toContain("74000000");
  });

  it("prefere a origem padrão salva quando ela está completa", () => {
    salvarOrigem("207", { cep: "01310100", cnpj: "12345678000190" });
    salvarOrigem("goias", { cep: "74000000", cnpj: "98765432000110" });
    definirOrigemPadrao("goias");

    expect(origemPadrao()?.id).toBe("goias");
    expect(localStorage.getItem(CHAVE_ORIGEM_PADRAO)).toBe("goias");
  });

  it("cai para a primeira origem completa quando a padrão está incompleta", () => {
    salvarOrigem("207", { cep: "01310100", cnpj: "12345678000190" });
    definirOrigemPadrao("goias");

    expect(origemPadrao()?.id).toBe("207");
  });

  it("não quebra quando o armazenamento tem lixo", () => {
    localStorage.setItem(CHAVE_ORIGENS, "não é json");

    const origens = lerOrigens();

    expect(origens).toHaveLength(2);
    expect(origens.every((o) => o.cep === "")).toBe(true);
  });
});
