import { describe, expect, it } from "vitest";
import { nomeDaTela } from "./nomeDaTela";

describe("nomeDaTela (etapa 121)", () => {
  it("acha o nome de uma rota do menu", () => {
    expect(nomeDaTela("/clientes")).toBe("Clientes");
  });

  it("registro filho herda o nome da lista", () => {
    const nome = nomeDaTela("/envios/abc-123");
    expect(nomeDaTela("/envios")).toBe(nome);
    expect(nome).not.toBeNull();
  });

  it("ignora barra final", () => {
    expect(nomeDaTela("/clientes/")).toBe("Clientes");
  });

  it("devolve null para rota fora do menu", () => {
    expect(nomeDaTela("/rota-que-nao-existe")).toBeNull();
  });
});
