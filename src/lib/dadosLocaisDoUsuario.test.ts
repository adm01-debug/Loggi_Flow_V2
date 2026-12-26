import { describe, expect, it, beforeEach } from "vitest";
import {
  CHAVES_LOCAIS_DO_USUARIO,
  limparDadosLocaisDoUsuario,
} from "./dadosLocaisDoUsuario";

describe("limparDadosLocaisDoUsuario (etapa 144)", () => {
  beforeEach(() => localStorage.clear());

  it("remove a fila offline e as origens de despacho", () => {
    CHAVES_LOCAIS_DO_USUARIO.forEach((chave) =>
      localStorage.setItem(chave, '{"x":1}'),
    );
    limparDadosLocaisDoUsuario();
    CHAVES_LOCAIS_DO_USUARIO.forEach((chave) =>
      expect(localStorage.getItem(chave)).toBeNull(),
    );
  });

  it("preserva preferencias que nao identificam o usuario", () => {
    localStorage.setItem("motion-preference", "reduzido");
    localStorage.setItem("theme", "dark");
    limparDadosLocaisDoUsuario();
    expect(localStorage.getItem("motion-preference")).toBe("reduzido");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

})
