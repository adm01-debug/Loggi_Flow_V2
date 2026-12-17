import { describe, expect, it } from "vitest";
import { ajustarContagem } from "./ajustarContagemNotificacoes";

describe("ajustarContagem (etapa 116)", () => {
  it("tira uma da contagem de não lidas na hora do clique", () => {
    expect(ajustarContagem({ total: 10, unread: 4 }, "lida")).toEqual({
      total: 10,
      unread: 3,
    });
  });

  it("não deixa a contagem ficar negativa", () => {
    expect(ajustarContagem({ total: 3, unread: 0 }, "lida")).toEqual({
      total: 3,
      unread: 0,
    });
  });

  it("ignora a página da lista, que tem outro formato", () => {
    const pagina = { data: [{ id: "1", read: false }], count: 1 };
    expect(ajustarContagem(pagina, "lida")).toBe(pagina);
  });

  it("ignora cache vazio ou sem a forma esperada", () => {
    expect(ajustarContagem(undefined, "lida")).toBeUndefined();
    expect(ajustarContagem("texto", "lida")).toBe("texto");
  });
});
