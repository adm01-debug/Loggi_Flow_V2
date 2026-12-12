import { describe, expect, it } from "vitest";
import {
  camposFaltando,
  mensagemDeFechamentoIncompleto,
  protocoloDaResposta,
} from "./cotacaoFechamento";

describe("fechamento da cotacao (etapa 041)", () => {
  const completo = {
    RecipientTaxIdRegistration: "12.345.678/0001-90",
    ContactName: "Maria",
    ContactPhone: "11999998888",
  };

  it("body completo nao tem pendencias", () => {
    expect(camposFaltando(completo)).toEqual([]);
  });

  it("lista contato e telefone quando faltam", () => {
    expect(
      camposFaltando({ RecipientTaxIdRegistration: "12345678000190" }),
    ).toEqual(["nome do contato", "telefone do contato"]);
  });

  it("mensagem nomeia o que falta para o operador resolver", () => {
    const msg = mensagemDeFechamentoIncompleto(["CNPJ do destinat\u00e1rio"]);
    expect(msg).toContain("CNPJ do destinat\u00e1rio");
  });

  it("protocolo sai de data/Result e ignora resposta sem numero", () => {
    expect(protocoloDaResposta({ data: { ProtocolNumber: "123" } })).toBe("123");
    expect(protocoloDaResposta({ Result: { Protocol: 456 } })).toBe("456");
    expect(protocoloDaResposta({ data: { Valor: 10 } })).toBeNull();
  });
});
