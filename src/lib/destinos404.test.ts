import { describe, expect, it } from "vitest";
import { DESTINOS_404, filtrarDestinos } from "./destinos404";

describe("filtrarDestinos", () => {
  it("sem termo mostra so os mais usados", () => {
    const resultado = filtrarDestinos("");
    expect(resultado).toHaveLength(6);
    expect(resultado[0].caminho).toBe("/");
  });

  it("acha pelo rotulo sem acento e em qualquer caixa", () => {
    expect(filtrarDestinos("ocorrencias").map((d) => d.caminho)).toEqual(["/ocorrencias"]);
    expect(filtrarDestinos("COTACOES").map((d) => d.rotulo)).toContain("Dashboard de Cotações");
  });

  it("acha pelo apelido que a pessoa usa, nao pelo nome da rota", () => {
    expect(filtrarDestinos("rastreio").map((d) => d.caminho)).toEqual(["/central-rastreamento"]);
    expect(filtrarDestinos("orcamento").map((d) => d.caminho)).toEqual(["/dashboard-cotacoes"]);
  });

  it("termo sem correspondencia devolve lista vazia", () => {
    expect(filtrarDestinos("xpto-inexistente")).toEqual([]);
  });

  it("todo destino aponta para uma rota interna", () => {
    for (const destino of DESTINOS_404) {
      expect(destino.caminho.startsWith("/")).toBe(true);
    }
  });
});
