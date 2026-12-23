import { describe, expect, it } from "vitest";

import {
  clienteSchema,
  mensagemDeValidacao,
  validateForm,
} from "./validations";

// Arquivo proprio porque `validations.test.ts` ja esta no teto de 400 linhas do
// `max-lines` (o orcamento de lint do repo e zero aviso).

describe("mensagemDeValidacao", () => {
  it("usa o rotulo do campo e junta os erros", () => {
    const conferido = validateForm(clienteSchema, {
      razao_social: "AB",
      endereco_completo: "Rua A",
    });
    expect(conferido.success).toBe(false);
    if (conferido.success) return;
    const texto = mensagemDeValidacao(conferido.errors);
    expect(texto).toContain("Razão social:");
    expect(texto).toContain("Endereço:");
    expect(texto).toContain(" · ");
  });

  it("repassa o erro geral sem rotulo de campo", () => {
    expect(mensagemDeValidacao({ _geral: "Dados invalidos" })).toBe(
      "Dados invalidos",
    );
  });

  it("CNPJ com digito verificador errado vira mensagem com rotulo", () => {
    const conferido = validateForm(clienteSchema, {
      razao_social: "Cliente Teste SA",
      endereco_completo: "Rua das Flores, 100",
      cnpj: "11.111.111/1111-11",
    });
    expect(conferido.success).toBe(false);
    if (conferido.success) return;
    expect(mensagemDeValidacao(conferido.errors)).toContain("CNPJ:");
  });
});
