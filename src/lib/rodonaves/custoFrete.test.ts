import { describe, expect, it } from "vitest";
import {
  custoPorDistancia,
  custoPorPeso,
  formatarIndicador,
} from "./custoFrete";

describe("custo por km e por kg da cotacao (etapa 047)", () => {
  it("divide o valor pela distancia", () => {
    expect(custoPorDistancia(1200, 800)).toBeCloseTo(1.5, 6);
  });

  it("divide o valor pelo peso", () => {
    expect(custoPorPeso(300, 40)).toBeCloseTo(7.5, 6);
  });

  it("nao calcula sem distancia, sem peso ou com valor zerado", () => {
    expect(custoPorDistancia(1200, undefined)).toBeUndefined();
    expect(custoPorDistancia(1200, 0)).toBeUndefined();
    expect(custoPorDistancia(0, 800)).toBeUndefined();
    expect(custoPorPeso(300, null)).toBeUndefined();
    expect(custoPorPeso(300, 0)).toBeUndefined();
    expect(custoPorPeso(undefined, 10)).toBeUndefined();
  });

  it("formata o indicador em reais", () => {
    expect(formatarIndicador(1.5, "/km")).toBe("R$ 1,50/km");
    expect(formatarIndicador(undefined, "/km")).toBeUndefined();
  });
});