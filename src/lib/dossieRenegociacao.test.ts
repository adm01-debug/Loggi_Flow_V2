import { describe, expect, it } from "vitest";
import { compararNaRota, montarDossie } from "./dossieRenegociacao";

describe("dossieRenegociacao", () => {
  it("consolida volume, frete medio, peso, UFs e concentracao", () => {
    const r = montarDossie([
      {
        valor_frete: 100,
        peso_kg: 10,
        cliente: { estado: "SP" },
        transportadora: { id: "t1", nome_fantasia: "Alfa" },
      },
      {
        valor_frete: 300,
        peso_kg: 30,
        cliente: { estado: "RJ" },
        transportadora: { id: "t1", nome_fantasia: "Alfa" },
      },
      {
        valor_frete: 100,
        peso_kg: 10,
        cliente: { estado: "SP" },
        transportadora: { id: "t2", nome_fantasia: "Beta" },
      },
    ]);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({
      transportadora_id: "t1",
      entregas: 2,
      frete_total: 400,
      frete_medio: 200,
      peso_kg: 40,
      ufs: ["RJ", "SP"],
      concentracao_pct: 80,
    });
    expect(r[0].custo_por_kg).toBeCloseTo(10, 5);
    expect(r[1].concentracao_pct).toBeCloseTo(20, 5);
  });

  it("calcula prazo cumprido apenas nas entregas com previsao e data efetiva", () => {
    const r = montarDossie([
      {
        valor_frete: 10,
        previsao_entrega: "2026-01-10",
        data_entrega_efetiva: "2026-01-09",
        transportadora: { id: "t1", nome_fantasia: "Alfa" },
      },
      {
        valor_frete: 10,
        previsao_entrega: "2026-01-10",
        data_entrega_efetiva: "2026-01-12",
        transportadora: { id: "t1", nome_fantasia: "Alfa" },
      },
      {
        valor_frete: 10,
        previsao_entrega: null,
        data_entrega_efetiva: null,
        transportadora: { id: "t1", nome_fantasia: "Alfa" },
      },
    ]);
    expect(r[0].entregas_com_prazo).toBe(2);
    expect(r[0].prazo_cumprido_pct).toBeCloseTo(50, 5);
  });

  it("ignora entrega sem transportadora ou sem frete", () => {
    const r = montarDossie([
      { valor_frete: 100, cliente: { estado: "SP" } },
      { valor_frete: null, transportadora: { id: "t1", nome_fantasia: "Alfa" } },
      { valor_frete: 50, transportadora: { id: "t1", nome_fantasia: "Alfa" } },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].entregas).toBe(1);
    expect(montarDossie([])).toEqual([]);
  });

  it("compara transportadoras na mesma UF e aponta a mais barata", () => {
    const r = compararNaRota([
      { valor_frete: 100, cliente: { estado: "SP" }, transportadora: { id: "a", nome_fantasia: "Alfa" } },
      { valor_frete: 120, cliente: { estado: "SP" }, transportadora: { id: "a", nome_fantasia: "Alfa" } },
      { valor_frete: 80, cliente: { estado: "SP" }, transportadora: { id: "b", nome_fantasia: "Beta" } },
      { valor_frete: 90, cliente: { estado: "SP" }, transportadora: { id: "b", nome_fantasia: "Beta" } },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].uf).toBe("SP");
    expect(r[0].mais_barata).toBe("Beta");
    expect(r[0].transportadoras.map((t) => t.transportadora_nome)).toEqual([
      "Beta",
      "Alfa",
    ]);
    expect(r[0].diferenca_pct).toBeCloseTo(((110 - 85) / 85) * 100, 5);
  });

  it("nao compara rota com uma unica transportadora elegivel", () => {
    const r = compararNaRota(
      [
        { valor_frete: 100, cliente: { estado: "SP" }, transportadora: { id: "a", nome_fantasia: "Alfa" } },
        { valor_frete: 100, cliente: { estado: "SP" }, transportadora: { id: "a", nome_fantasia: "Alfa" } },
        { valor_frete: 100, cliente: { estado: "MG" }, transportadora: { id: "b", nome_fantasia: "Beta" } },
      ],
      2,
    );
    expect(r).toHaveLength(1);
    expect(r[0].uf).toBe("SP");
    expect(r[0].diferenca_pct).toBeNull();
  });

  it("nao quebra com entrada vazia", () => {
    expect(compararNaRota(null)).toEqual([]);
  });
});
