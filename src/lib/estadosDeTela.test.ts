import { describe, expect, it } from "vitest";
import { estadoDaTela } from "./estadosDeTela";

const base = { isLoading: false, isError: false, temItens: true };

describe("estado da tela (etapa 130)", () => {
  it("carregando tem prioridade sobre tudo", () => {
    expect(estadoDaTela({ ...base, isLoading: true, isError: true })).toBe(
      "carregando",
    );
  });

  it("erro antes de vazio — uma lista que falhou nao esta vazia", () => {
    expect(estadoDaTela({ ...base, isError: true, temItens: false })).toBe(
      "erro",
    );
  });

  it("recarga que falha mantem os itens ja carregados", () => {
    expect(estadoDaTela({ ...base, isError: true })).toBe("cheio");
  });

  it("sem itens e sem erro e vazio", () => {
    expect(estadoDaTela({ ...base, temItens: false })).toBe("vazio");
  });

  it("com itens e cheio", () => {
    expect(estadoDaTela(base)).toBe("cheio");
  });
});
