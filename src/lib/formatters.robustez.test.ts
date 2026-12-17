import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  formatDuration,
  formatHours,
  formatNumber,
  formatPercent,
  parseLocaleNumber,
} from "./formatters";

// Arquivo separado de formatters.test.ts de proposito: os dois juntos passam de
// 400 linhas e estouram o `max-lines`, que e orcamento de CI (AGENTS.md).
// Aqui ficam os consertos de robustez numerica; la, o formato de cada funcao.

describe("entrada nao numerica nao vaza para a tela", () => {
  // Este grupo nasceu congelando o defeito ("R$ NaN" no card) e virou a prova
  // do conserto: uma divisao por zero em qualquer KPI escrevia NaN na tela.
  it("NaN e Infinity viram o mesmo traco do vazio em moeda, numero e percentual", () => {
    expect(formatCurrency(Number.NaN)).toBe("-");
    expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe("-");
    expect(formatNumber(Number.NaN)).toBe("-");
    expect(formatNumber(Number.NEGATIVE_INFINITY)).toBe("-");
    expect(formatPercent(Number.NaN)).toBe("-");
  });

  it("NaN em duracao nao cai mais no ramo de horas", () => {
    // O pior do defeito antigo nao era o "NaN": `NaN < 60` e false, entao a
    // saida era "NaNh" / "NaNd" e mentia TAMBEM a unidade.
    expect(formatDuration(Number.NaN)).toBe("-");
    expect(formatHours(Number.NaN)).toBe("-");
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe("-");
    expect(formatHours(Number.POSITIVE_INFINITY)).toBe("-");
  });

  it("duracao fracionaria arredonda em vez de escrever ponto decimal", () => {
    expect(formatDuration(90.5)).toBe("1h 31min");
    expect(formatDuration(90.4)).toBe("1h 30min");
    // 59,6 arredonda para 60, que ja nao e menor que 60: vira "1h".
    expect(formatDuration(59.6)).toBe("1h");
    expect(formatDuration(59.4)).toBe("59min");
  });

  it("duracao negativa continua passando (contrato atual, nao defeito novo)", () => {
    expect(formatDuration(-5)).toBe("-5min");
    expect(formatHours(-1)).toBe("-1,0h");
  });

  it("valor que arredonda para zero sai sem sinal", () => {
    expect(formatNumber(-0.4)).toBe("0");
    expect(formatNumber(-0.004, 2)).toBe("0,00");
    expect(formatPercent(-0.04)).toBe("0,0%");
    // Valor que NAO arredonda para zero mantem o sinal.
    expect(formatNumber(-0.6)).toBe("-1");
  });
});

describe("parseLocaleNumber: milhar BR so com ponto (dinheiro)", () => {
  // Caminho real: `valor` da importacao de conciliacao
  // (src/lib/conciliacaoImport.ts:85) e preco de frete
  // (src/components/transportadoras/NormalizationMapping.tsx:43). Antes do
  // conserto "1.250" virava 1,25 - erro de 1000x, calado, em dinheiro.
  it("le agrupamento de milhar como milhar", () => {
    expect(parseLocaleNumber("1.250")).toBe(1250);
    expect(parseLocaleNumber("12.500")).toBe(12500);
    expect(parseLocaleNumber("1.250.000")).toBe(1250000);
    expect(parseLocaleNumber("R$ 1.250")).toBe(1250);
    expect(parseLocaleNumber("-1.250")).toBe(-1250);
  });

  it("ponto que nao e agrupamento segue decimal", () => {
    expect(parseLocaleNumber("1.25")).toBe(1.25);
    expect(parseLocaleNumber("1.2500")).toBe(1.25);
    expect(parseLocaleNumber("0.35")).toBe(0.35);
    expect(parseLocaleNumber("1234.56")).toBe(1234.56);
  });

  it("nao mexe nos formatos que a virgula ja desambiguava", () => {
    expect(parseLocaleNumber("1.250,00")).toBe(1250);
    expect(parseLocaleNumber("1,250.00")).toBe(1250);
    expect(parseLocaleNumber("1250,75")).toBe(1250.75);
  });
});
