/**
 * Etapa 068: o painel mostrava `erro.message` cru da edge ("invalid_value",
 * "decrypt_failed"). Ninguém sabe o que corrigir com isso.
 */
import { describe, expect, it } from "vitest";
import { mensagemDaFalha } from "./mensagemFalhaCriptografia";

const comCodigo = (code: string, path?: string) => ({
  context: { code, fields: path ? [{ path, message: "" }] : [] },
});

describe("mensagemDaFalha", () => {
  it("aponta o limite quando o valor é inválido", () => {
    expect(mensagemDaFalha(comCodigo("VALIDATION_FAILED", "value"))).toContain(
      "8.192",
    );
  });

  it("diz que a ação é desconhecida", () => {
    expect(mensagemDaFalha(comCodigo("VALIDATION_FAILED", "action"))).toContain(
      "Operação desconhecida",
    );
  });

  it("manda entrar de novo quando a sessão expirou", () => {
    expect(mensagemDaFalha(comCodigo("UNAUTHORIZED"))).toContain("Entre novamente");
  });

  it("pede espera quando há rate limit", () => {
    expect(mensagemDaFalha(comCodigo("RATE_LIMITED"))).toContain("Aguarde");
  });

  it("não vaza texto técnico em erro desconhecido", () => {
    const texto = mensagemDaFalha(new Error("invalid_value"));
    expect(texto).not.toContain("invalid_value");
    expect(texto).toContain("Tente novamente");
  });

  it("não quebra com erro nulo", () => {
    expect(mensagemDaFalha(null)).toBeTruthy();
  });
});