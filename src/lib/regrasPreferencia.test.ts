import { beforeEach, describe, expect, it } from "vitest";
import {
  buscarRegra,
  CHAVE_REGRAS,
  listarRegras,
  paraPayload,
  removerRegra,
  salvarRegra,
} from "./regrasPreferencia";

beforeEach(() => localStorage.clear());

describe("regrasPreferencia", () => {
  it("salva, atualiza e lista sem duplicar a chave", () => {
    salvarRegra({ chave: "acme", nome: "ACME", proibidas: ["Total Express"], fragil: false, volumosa: false });
    salvarRegra({ chave: "acme", nome: "ACME Ltda", proibidas: ["Total Express", " "], fragil: true, volumosa: false });
    const regras = listarRegras();
    expect(regras).toHaveLength(1);
    expect(regras[0].nome).toBe("ACME Ltda");
    expect(regras[0].proibidas).toEqual(["Total Express"]);
  });

  it("ignora regra sem chave", () => {
    salvarRegra({ chave: "  ", nome: "x", proibidas: [], fragil: false, volumosa: false });
    expect(listarRegras()).toEqual([]);
  });

  it("remove regra", () => {
    salvarRegra({ chave: "acme", nome: "ACME", proibidas: [], fragil: false, volumosa: false });
    removerRegra("acme");
    expect(buscarRegra("acme")).toBeNull();
  });

  it("payload vazio vira undefined e payload completo vira snake_case", () => {
    expect(paraPayload(null)).toBeUndefined();
    expect(paraPayload({ chave: "x", nome: "x", proibidas: [], fragil: false, volumosa: false })).toBeUndefined();
    expect(
      paraPayload({ chave: "x", nome: "x", proibidas: ["a"], preferida: "Braspress", fragil: true, volumosa: false }),
    ).toEqual({
      transportadoras_proibidas: ["a"],
      transportadora_preferida: "Braspress",
      carga_fragil: true,
    });
  });

  it("sobrevive a JSON invalido no storage", () => {
    localStorage.setItem(CHAVE_REGRAS, "{nao e json");
    expect(listarRegras()).toEqual([]);
  });
});
