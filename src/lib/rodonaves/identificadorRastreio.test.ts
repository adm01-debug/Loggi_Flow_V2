import { beforeEach, describe, expect, it } from "vitest";
import {
  chaveDoPedido,
  esquecerIdentificadores,
  identificadorLembrado,
  lembrarIdentificadorUsado,
} from "./identificadorRastreio";

describe("etapa 053: memoria do identificador que funcionou", () => {
  beforeEach(() => {
    esquecerIdentificadores();
  });

  it("usa a chave da NF-e como chave do pedido, antes do protocolo e da NF", () => {
    expect(
      chaveDoPedido({ invoiceKey: "CHAVE", protocolNumber: "P1", nfNumero: "9" }),
    ).toBe("CHAVE");
    expect(chaveDoPedido({ protocolNumber: "P1", nfNumero: "9" })).toBe("P1");
    expect(chaveDoPedido({ nfNumero: " 9 " })).toBe("9");
    expect(chaveDoPedido({ nfNumero: "   " })).toBeNull();
  });

  it("lembra o identificador para o mesmo pedido", () => {
    const pedido = { nfNumero: "1234" };
    lembrarIdentificadorUsado(pedido, {
      tipo: "invoiceKey",
      rotulo: "chave da NF-e",
      final: "…2345",
    });
    expect(identificadorLembrado(pedido)?.tipo).toBe("invoiceKey");
  });

  it("nao guarda nada sem identificador usado ou sem pedido", () => {
    lembrarIdentificadorUsado({ nfNumero: "1234" }, null);
    expect(identificadorLembrado({ nfNumero: "1234" })).toBeNull();
    lembrarIdentificadorUsado({}, { tipo: "nfNumero", rotulo: "numero da NF" });
    expect(identificadorLembrado({ nfNumero: "1234" })).toBeNull();
  });

  it("guarda no maximo 50 pedidos, descartando o mais antigo", () => {
    for (let i = 0; i < 55; i++) {
      lembrarIdentificadorUsado(
        { nfNumero: String(i) },
        { tipo: "nfNumero", rotulo: "numero da NF" },
      );
    }
    expect(identificadorLembrado({ nfNumero: "0" })).toBeNull();
    expect(identificadorLembrado({ nfNumero: "54" })?.tipo).toBe("nfNumero");
  });
});