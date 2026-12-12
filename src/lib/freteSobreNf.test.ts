import { describe, expect, it } from "vitest";
import {
  agruparFreteSobreNfPorMes,
  avaliarFreteSobreNf,
  limiteDoTipo,
  LIMITES_PADRAO_FRETE_SOBRE_NF,
} from "./freteSobreNf";

describe("freteSobreNf", () => {
  it("acusa o caso real NF R$ 5 com frete R$ 96,89 como critico", () => {
    const r = avaliarFreteSobreNf({ valor_frete: 96.89, valor_nf: 5 });
    expect(r).not.toBeNull();
    expect(r?.percentual).toBeCloseTo(1937.8, 1);
    expect(r?.excedido).toBe(true);
    expect(r?.severidade).toBe("critico");
  });

  it("usa o limite do tipo de frete", () => {
    expect(limiteDoTipo("cortesia")).toBe(100);
    expect(limiteDoTipo(null)).toBe(LIMITES_PADRAO_FRETE_SOBRE_NF.cif);
    const r = avaliarFreteSobreNf({
      valor_frete: 80,
      valor_nf: 100,
      tipo_frete: "cortesia",
    });
    expect(r?.excedido).toBe(false);
    expect(r?.severidade).toBe("ok");
  });

  it("marca atencao entre o limite e o dobro do limite", () => {
    const r = avaliarFreteSobreNf({ valor_frete: 40, valor_nf: 100 });
    expect(r?.severidade).toBe("atencao");
    expect(r?.limite).toBe(30);
  });

  it("respeita limites customizados", () => {
    const limites = { cif: 10, fob: 10, cortesia: 200 };
    const r = avaliarFreteSobreNf(
      { valor_frete: 15, valor_nf: 100, tipo_frete: "cif" },
      limites,
    );
    expect(r?.excedido).toBe(true);
    expect(r?.limite).toBe(10);
  });

  it("nao julga sem frete ou sem NF", () => {
    expect(avaliarFreteSobreNf({ valor_frete: null, valor_nf: 100 })).toBeNull();
    expect(avaliarFreteSobreNf({ valor_frete: 100, valor_nf: 0 })).toBeNull();
    expect(avaliarFreteSobreNf({})).toBeNull();
  });
});

describe("agruparFreteSobreNfPorMes", () => {
  it("conta por mes e guarda o pior percentual", () => {
    const r = agruparFreteSobreNfPorMes([
      { created_at: "2026-02-10T12:00:00Z", percentual: 120, severidade: "atencao" },
      { created_at: "2026-02-28T12:00:00Z", percentual: 900, severidade: "critico" },
      { created_at: "2026-01-05T12:00:00Z", percentual: 50, severidade: "atencao" },
      { created_at: null, percentual: 999, severidade: "critico" },
      { created_at: "invalida", percentual: 999, severidade: "critico" },
    ]);
    expect(r).toEqual([
      { mes: "2026-02", total: 2, criticos: 1, pior_percentual: 900 },
      { mes: "2026-01", total: 1, criticos: 0, pior_percentual: 50 },
    ]);
  });
});
