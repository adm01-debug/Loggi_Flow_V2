import { describe, expect, it } from "vitest";
import {
  AMOUNT_BY_PAGE_PEQUENO,
  dividirJanela,
  fretesDoLote,
  janelasDiarias,
  janelasMensais,
  paginaRepetida,
  resumoDaVarredura,
} from "../../../supabase/functions/_shared/rodonaves-batch";

describe("fretesDoLote", () => {
  it("identifica o frete por CT-e, protocolo ou NF", () => {
    const fretes = fretesDoLote({
      Data: [
        { cTeNumber: 123, events: [{}] },
        { ProtocolNumber: "ABC", Events: [{}, {}] },
        { nfNumero: "999" },
      ],
    });
    expect(fretes.map((f) => f.chave)).toEqual(["123", "ABC", "999"]);
    expect(fretes.map((f) => f.eventos)).toEqual([1, 2, 0]);
  });

  it("sem identificador o registro é ignorado e a chave não se repete", () => {
    const fretes = fretesDoLote([
      { events: [{}] },
      { cTeNumber: 7 },
      { CteNumber: "7" },
    ]);
    expect(fretes.map((f) => f.chave)).toEqual(["7"]);
  });

  it("payload vazio devolve lista vazia", () => {
    expect(fretesDoLote(null)).toEqual([]);
    expect(fretesDoLote("texto")).toEqual([]);
  });
});

describe("paginaRepetida", () => {
  const frete = (chave: string) => ({
    chave,
    cte: chave,
    protocolo: null,
    nf: null,
    eventos: 1,
  });

  it("detecta a página que o portal devolveu igual", () => {
    const vistas = new Set(["1", "2"]);
    expect(paginaRepetida(vistas, [frete("1"), frete("2")])).toBe(true);
  });

  it("página com frete novo não é repetida", () => {
    const vistas = new Set(["1", "2"]);
    expect(paginaRepetida(vistas, [frete("2"), frete("3")])).toBe(false);
  });

  it("página vazia não é repetida", () => {
    expect(paginaRepetida(new Set(["1"]), [])).toBe(false);
  });
});

describe("dividirJanela", () => {
  it("divide um mês em duas metades", () => {
    expect(dividirJanela({ inicio: "2026-12-01", fim: "2026-12-31" })).toEqual([
      { inicio: "2026-12-01", fim: "2026-12-16" },
      { inicio: "2026-12-17", fim: "2026-12-31" },
    ]);
  });

  it("não divide janela de um dia", () => {
    expect(dividirJanela({ inicio: "2026-12-10", fim: "2026-12-10" })).toBeNull();
    expect(dividirJanela({ inicio: "2026-12-10", fim: "2026-12-09" })).toBeNull();
  });
});

describe("janelasDiarias", () => {
  it("cobre o período dia a dia", () => {
    const janelas = janelasDiarias("2026-12-01", "2026-12-03");
    expect(janelas).toEqual([
      { inicio: "2026-12-01", fim: "2026-12-01" },
      { inicio: "2026-12-02", fim: "2026-12-02" },
      { inicio: "2026-12-03", fim: "2026-12-03" },
    ]);
  });

  it("período invertido devolve vazio", () => {
    expect(janelasDiarias("2026-12-03", "2026-12-01")).toEqual([]);
    expect(janelasDiarias("ontem", "hoje")).toEqual([]);
  });
});

describe("janelasMensais", () => {
  it("carga histórica desde out/2022 fecha o último mês no fim do período", () => {
    const janelas = janelasMensais("2022-10-01", "2022-12-15");
    expect(janelas).toEqual([
      { inicio: "2022-10-01", fim: "2022-10-31" },
      { inicio: "2022-11-01", fim: "2022-11-30" },
      { inicio: "2022-12-01", fim: "2022-12-15" },
    ]);
  });
});

describe("resumoDaVarredura", () => {
  it("soma fretes e aponta janela cortada ou repetida", () => {
    const resumo = resumoDaVarredura([
      { inicio: "2026-12-01", fim: "2026-12-01", paginas: 2, fretes: 30, cortada: true, repetida: false },
      { inicio: "2026-12-02", fim: "2026-12-02", paginas: 1, fretes: 5, cortada: false, repetida: true },
    ]);
    expect(resumo).toMatchObject({ janelas: 2, fretes: 35, cortadas: 1, repetidas: 1 });
    expect(resumo.porJanela[0]).toBe("2026-12-01..2026-12-01: 30 frete(s) em 2 página(s) [cortada]");
  });
});

describe("AMOUNT_BY_PAGE_PEQUENO", () => {
  it("continua sendo página pequena", () => {
    expect(AMOUNT_BY_PAGE_PEQUENO).toBeLessThanOrEqual(50);
  });
});
