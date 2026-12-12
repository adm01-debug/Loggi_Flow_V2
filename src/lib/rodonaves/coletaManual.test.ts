import { describe, expect, it } from "vitest";
import { primeiroErroDaColeta, validarColetaManual } from "./coletaManual";

const COMPLETA = {
  senderTaxId: "12.345.678/0001-90",
  recipientTaxId: "987.654.321-00",
  pickupDate: "2026-12-15",
  street: "Rua A",
  number: "100",
  neighborhood: "Centro",
  city: "Curitiba",
  state: "PR",
  zipCode: "80000-000",
  volumes: "2",
  weight: "10",
};

describe("validarColetaManual", () => {
  it("aceita a coleta com todos os campos obrigatorios", () => {
    expect(validarColetaManual(COMPLETA)).toEqual({ valido: true, erros: [] });
  });

  it("exige o tomador com a mensagem da RTE", () => {
    const resultado = validarColetaManual({ ...COMPLETA, recipientTaxId: "" });
    expect(resultado.valido).toBe(false);
    expect(resultado.erros).toContain("O tomador e obrigatorio");
    expect(primeiroErroDaColeta(resultado)).toBe("O tomador e obrigatorio");
  });

  it("recusa CNPJ incompleto e CEP fora de 8 digitos", () => {
    const resultado = validarColetaManual({
      ...COMPLETA,
      senderTaxId: "123",
      zipCode: "800",
    });
    expect(resultado.erros).toEqual([
      "CNPJ/CPF do remetente incompleto",
      "CEP deve ter 8 digitos",
    ]);
  });

  it("exige ao menos um volume", () => {
    expect(validarColetaManual({ ...COMPLETA, volumes: "0" }).erros).toEqual([
      "Informe ao menos 1 volume",
    ]);
  });
});
