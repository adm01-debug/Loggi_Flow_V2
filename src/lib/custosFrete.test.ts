import { describe, expect, it } from "vitest";
import {
  agruparCustoPorCliente,
  distanciaDaEntrega,
  FATOR_CUBAGEM_RODOVIARIO,
  indicadoresUnitarios,
  margemGeral,
  margemPorCliente,
  pesoCobrado,
  pesoCubadoDaEmbalagem,
} from "./custosFrete";

describe("custosFrete", () => {
  it("usa o peso cubado quando existir", () => {
    expect(pesoCobrado({ peso_kg: 10, peso_cubado_kg: 14 })).toBe(14);
    expect(pesoCobrado({ peso_kg: 10, peso_cubado_kg: null })).toBe(10);
    expect(pesoCobrado({})).toBe(0);
  });

  it("calcula o peso cubado das dimensoes pelo fator rodoviario", () => {
    // 40x30x20 cm = 0,024 m3; x300 = 7,2 kg
    expect(
      pesoCubadoDaEmbalagem({ comprimento: 40, largura: 30, altura: 20 }, 1),
    ).toBe(7.2);
    // dois volumes dobram o cubado
    expect(
      pesoCubadoDaEmbalagem({ comprimento: 40, largura: 30, altura: 20 }, 2),
    ).toBe(14.4);
    // aceita string, como o jsonb volta do banco
    expect(
      pesoCubadoDaEmbalagem({ comprimento: "40", largura: "30", altura: "20" }, "1"),
    ).toBe(7.2);
    expect(FATOR_CUBAGEM_RODOVIARIO).toBe(300);
  });

  it("devolve null quando nao da para cubar, para cair no peso real", () => {
    expect(pesoCubadoDaEmbalagem(null, 1)).toBeNull();
    expect(pesoCubadoDaEmbalagem({ comprimento: 40, largura: 30 }, 1)).toBeNull();
    expect(
      pesoCubadoDaEmbalagem({ comprimento: 40, largura: 30, altura: 0 }, 1),
    ).toBeNull();
    expect(
      pesoCubadoDaEmbalagem({ comprimento: 40, largura: 30, altura: 20 }, 1, 0),
    ).toBeNull();
  });

  it("trata volumes ausente como uma caixa", () => {
    expect(
      pesoCubadoDaEmbalagem({ comprimento: 40, largura: 30, altura: 20 }, null),
    ).toBe(7.2);
  });

  it("pega a primeira distancia valida da cotacao", () => {
    expect(
      distanciaDaEntrega({ cotacoes_frete: [{ distancia_km: 0 }, { distancia_km: 320 }] }),
    ).toBe(320);
    expect(distanciaDaEntrega({ cotacoes_frete: [] })).toBe(0);
    expect(distanciaDaEntrega({})).toBe(0);
  });

  it("agrupa gasto por cliente e ordena do maior para o menor", () => {
    const r = agruparCustoPorCliente([
      { valor_frete: 100, cliente: { id: "a", razao_social: "Alfa", estado: "SP" } },
      { valor_frete: 300, cliente: { id: "b", razao_social: "Beta", estado: "RJ" } },
      { valor_frete: 50, cliente: { id: "a", razao_social: "Alfa", estado: "SP" } },
      { valor_frete: null, cliente: { id: "c", razao_social: "Gama", estado: null } },
      { valor_frete: 10 },
    ]);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({
      cliente_id: "b",
      cliente_nome: "Beta",
      total_value: 300,
      total_deliveries: 1,
      avg_value: 300,
    });
    expect(r[1]).toMatchObject({ cliente_id: "a", total_value: 150, total_deliveries: 2 });
    expect(r[1].avg_value).toBe(75);
  });

  it("calcula R$/kg, R$/km e R$/pedido", () => {
    const r = indicadoresUnitarios([
      {
        valor_frete: 100,
        peso_kg: 10,
        peso_cubado_kg: 20,
        cotacoes_frete: [{ distancia_km: 100 }],
      },
      { valor_frete: 50, peso_kg: 5, cotacoes_frete: [{ distancia_km: 50 }] },
      { valor_frete: null, peso_kg: 99, cotacoes_frete: [{ distancia_km: 999 }] },
    ]);
    expect(r.total_weight_kg).toBe(25);
    expect(r.total_km).toBe(150);
    expect(r.cost_per_kg).toBeCloseTo(6, 5);
    expect(r.cost_per_km).toBeCloseTo(1, 5);
    expect(r.cost_per_order).toBeCloseTo(75, 5);
  });

  it("nao divide por zero quando falta peso ou distancia", () => {
    const r = indicadoresUnitarios([{ valor_frete: 80, peso_kg: null }]);
    expect(r.cost_per_kg).toBeNull();
    expect(r.cost_per_km).toBeNull();
    expect(r.cost_per_order).toBe(80);
    expect(indicadoresUnitarios([])).toEqual({
      total_weight_kg: 0,
      total_km: 0,
      cost_per_kg: null,
      cost_per_km: null,
      cost_per_order: 0,
    });
  });

  it("calcula margem apos o frete sobre o valor da NF", () => {
    const r = margemGeral([
      { valor_frete: 50, valor_nf: 250 },
      { valor_frete: 100, valor_nf: 250 },
    ]);
    expect(r.receita).toBe(500);
    expect(r.frete).toBe(150);
    expect(r.margem).toBe(350);
    expect(r.margem_pct).toBeCloseTo(70, 5);
    expect(r.total_deliveries).toBe(2);
  });

  it("ignora entrega sem frete ou sem NF", () => {
    const r = margemGeral([
      { valor_frete: 0, valor_nf: 250 },
      { valor_frete: 40, valor_nf: null },
      { valor_frete: 10, valor_nf: 100 },
    ]);
    expect(r.receita).toBe(100);
    expect(r.frete).toBe(10);
    expect(r.total_deliveries).toBe(1);
    expect(margemGeral([]).margem_pct).toBeNull();
  });

  it("ranqueia clientes pela margem mais apertada primeiro", () => {
    const r = margemPorCliente([
      { valor_frete: 90, valor_nf: 100, cliente: { id: "a", razao_social: "Apertado" } },
      { valor_frete: 10, valor_nf: 200, cliente: { id: "b", razao_social: "Folgado" } },
      { valor_frete: 5, valor_nf: 100, cliente: { id: "a", razao_social: "Apertado" } },
    ]);
    expect(r.map((c) => c.cliente_nome)).toEqual(["Apertado", "Folgado"]);
    expect(r[0].margem).toBe(200 - 95);
    expect(r[0].margem_pct).toBeCloseTo((105 / 200) * 100, 5);
  });
});
