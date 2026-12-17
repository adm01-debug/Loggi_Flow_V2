import { describe, expect, it } from "vitest";
import {
  RECEBEDOR_MAX,
  camposBaixaEntrega,
  validarRecebedor,
} from "./entregaRecebedor";

describe("validarRecebedor", () => {
  it("aplica trim", () => {
    expect(validarRecebedor("  Maria Souza  ")).toEqual({
      ok: true,
      valor: "Maria Souza",
    });
  });

  it("recusa vazio e só espaços", () => {
    expect(validarRecebedor("").ok).toBe(false);
    expect(validarRecebedor("   ").ok).toBe(false);
  });

  it("aceita exatamente o máximo e recusa acima dele", () => {
    expect(validarRecebedor("a".repeat(RECEBEDOR_MAX)).ok).toBe(true);
    expect(validarRecebedor("a".repeat(RECEBEDOR_MAX + 1)).ok).toBe(false);
  });

  it("mede o tamanho depois do trim", () => {
    expect(validarRecebedor(` ${"a".repeat(RECEBEDOR_MAX)} `).ok).toBe(true);
  });
});

describe("camposBaixaEntrega", () => {
  it("devolve recebedor aparado e data ISO", () => {
    const c = camposBaixaEntrega("  João  ");
    expect(c.recebedor).toBe("João");
    expect(new Date(c.data_entrega_efetiva).toISOString()).toBe(
      c.data_entrega_efetiva,
    );
  });

  it("lança sem recebedor válido", () => {
    expect(() => camposBaixaEntrega(undefined)).toThrow(/nome de quem recebeu/);
    expect(() => camposBaixaEntrega("   ")).toThrow();
    expect(() => camposBaixaEntrega("a".repeat(121))).toThrow(/120/);
  });
});
