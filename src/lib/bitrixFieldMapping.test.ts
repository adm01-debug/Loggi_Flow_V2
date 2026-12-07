import { describe, expect, it } from "vitest";
import {
  comCampo,
  exibirValor,
  lerFieldMapping,
  semCampo,
  validarEntrada,
} from "./bitrixFieldMapping";

describe("bitrixFieldMapping", () => {
  it("owner_id vira numero (a edge ignora texto)", () => {
    expect(validarEntrada("owner_id", " 12 ")).toEqual({ valor: 12 });
  });

  it.each(["0", "-3", "1.5", "abc"])("rejeita owner_id %s", (v) => {
    expect(validarEntrada("owner_id", v)).toHaveProperty("erro");
  });

  it("rejeita chave invalida e valor vazio", () => {
    expect(validarEntrada("a b", "1")).toHaveProperty("erro");
    expect(validarEntrada("extra", "  ")).toHaveProperty("erro");
  });

  it("campo livre guarda texto", () => {
    expect(validarEntrada("extra", "x")).toEqual({ valor: "x" });
  });

  it("lerFieldMapping so aceita objeto simples", () => {
    expect(lerFieldMapping(null)).toEqual({});
    expect(lerFieldMapping([1])).toEqual({});
    expect(lerFieldMapping({ owner_id: 1 })).toEqual({ owner_id: 1 });
  });

  it("comCampo e semCampo nao mutam o original", () => {
    const base = { owner_id: 1 };
    expect(comCampo(base, "responsible_id", 2)).toEqual({
      owner_id: 1,
      responsible_id: 2,
    });
    expect(semCampo(base, "owner_id")).toEqual({});
    expect(base).toEqual({ owner_id: 1 });
  });

  it("mascara o application_token", () => {
    expect(exibirValor("application_token", "segredo1234")).toBe("••••1234");
    expect(exibirValor("owner_id", 7)).toBe("7");
  });
});
