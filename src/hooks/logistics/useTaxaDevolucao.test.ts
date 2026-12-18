import { describe, expect, it } from "vitest";
import {
  DIAS_DA_TAXA_DEVOLUCAO,
  baseDaTaxaDevolucao,
  rotuloDaTaxaDevolucao,
  type TaxaDevolucao,
} from "./useTaxaDevolucao";

const taxa = (
  devolucoes: number,
  entregas: number,
): TaxaDevolucao => ({
  devolucoes,
  entregas,
  percentual: entregas === 0 ? null : (devolucoes / entregas) * 100,
});

describe("rotulo da taxa de devolucao", () => {
  it("mostra o percentual com uma casa", () => {
    expect(rotuloDaTaxaDevolucao(taxa(3, 120), false, false)).toBe("2.5%");
    expect(rotuloDaTaxaDevolucao(taxa(0, 50), false, false)).toBe("0.0%");
  });

  // O estado medido na producao em 2026-12-18: zero entregas. O card mostrava
  // "4.2%" chumbado; mostrar 0% no lugar seria mentir de novo, so que para
  // baixo ("nenhuma devolucao"). Sem base, nao ha numero.
  it("sem entregas na janela nao inventa numero", () => {
    expect(rotuloDaTaxaDevolucao(taxa(0, 0), false, false)).toBe("—");
    expect(rotuloDaTaxaDevolucao(taxa(1, 0), false, false)).toBe("—");
  });

  it("carregando e erro tem cada um o seu estado", () => {
    expect(rotuloDaTaxaDevolucao(undefined, true, false)).toBe("…");
    expect(rotuloDaTaxaDevolucao(undefined, false, true)).toBe("—");
    expect(rotuloDaTaxaDevolucao(taxa(3, 120), false, true)).toBe("—");
  });
});

describe("base do calculo exibida ao operador", () => {
  it("diz de onde veio o numero", () => {
    expect(baseDaTaxaDevolucao(taxa(3, 120), false, false)).toBe(
      `3 de 120 entregas · ${DIAS_DA_TAXA_DEVOLUCAO} dias`,
    );
  });

  it("explica a ausencia em vez de ficar em branco", () => {
    expect(baseDaTaxaDevolucao(taxa(0, 0), false, false)).toBe(
      `sem entregas nos últimos ${DIAS_DA_TAXA_DEVOLUCAO} dias`,
    );
    expect(baseDaTaxaDevolucao(undefined, true, false)).toBe("calculando…");
    expect(baseDaTaxaDevolucao(undefined, false, true)).toBe(
      "não foi possível calcular",
    );
  });
});
