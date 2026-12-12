import { describe, expect, it } from "vitest";
import {
  acaoParaCategoria,
  avaliarEvento,
  categoriaDoEvento,
  resumoAcoesDoRastreio,
  resumoAcoesDosEventos,
} from "./acoesDaOcorrencia";
import type { TrackingResponse } from "./trackingTypes";

const evento = (campos: Partial<Record<string, string>> = {}) =>
  ({ system: "event", ...campos }) as Parameters<typeof avaliarEvento>[0];

describe("categoriaDoEvento", () => {
  it("traduz o codigo de ocorrencia do portal", () => {
    expect(categoriaDoEvento({ codigo: "6" })).toBe("endereco_nao_localizado");
    expect(categoriaDoEvento({ codigo: "23" })).toBe("extravio");
    expect(categoriaDoEvento({ codigo: "27" })).toBe("extravio");
    expect(categoriaDoEvento({ codigo: "3" })).toBe("recusa");
  });

  it("evento operacional nao vira excecao", () => {
    expect(categoriaDoEvento({ codigo: "1" })).toBeNull();
    expect(categoriaDoEvento({ codigo: null })).toBeNull();
    expect(categoriaDoEvento({ codigo: "" })).toBeNull();
  });
});

describe("avaliarEvento", () => {
  it("proceda 5 pede confirmacao de endereco", () => {
    const r = avaliarEvento(evento({ procedaCode: "5" }));
    expect(r).toEqual({
      tipo: "acao",
      acao: expect.objectContaining({
        categoria: "endereco_nao_localizado",
        acao: "confirmar-endereco",
        critico: false,
      }),
    });
  });

  it("recusa leva a devolucao e e critica", () => {
    const r = avaliarEvento(evento({ procedaCode: "3" }));
    expect(r).toMatchObject({
      tipo: "acao",
      acao: { acao: "devolucao", critico: true },
    });
  });

  it("proceda 9 (extravio) vira alerta critico, nao acao", () => {
    expect(avaliarEvento(evento({ procedaCode: "9" }))).toEqual({
      tipo: "extravio",
    });
  });

  it("evento neutro nao sugere nada", () => {
    expect(avaliarEvento(evento({ eventCode: "1" }))).toBeNull();
  });
});

describe("resumoAcoesDosEventos", () => {
  it("nao repete categoria e para no extravio", () => {
    const r = resumoAcoesDosEventos([
      evento({ procedaCode: "2" }),
      evento({ procedaCode: "6" }),
      evento({ procedaCode: "9" }),
      evento({ procedaCode: "3" }),
    ]);
    expect(r.extravio).toBe(true);
    expect(r.acoes.map((a) => a.categoria)).toEqual([
      "tentativa",
      "pessoa_nao_localizada",
    ]);
  });

  it("sem excecao devolve lista vazia", () => {
    expect(resumoAcoesDosEventos([evento({ eventCode: "1" })])).toEqual({
      acoes: [],
      extravio: false,
    });
  });
});

describe("resumoAcoesDoRastreio", () => {
  it("le a linha do tempo normalizada, do evento mais novo para o antigo", () => {
    const rastreio: TrackingResponse = {
      events: [
        { codigo: "1", descricao: "Entrega", data: "2026-12-01", hora: "10:00", cidade: null, uf: null, filial: null },
        { codigo: "6", descricao: "Endereco", data: "2026-12-02", hora: "09:00", cidade: null, uf: null, filial: null },
      ],
      vazio: false,
    };
    const r = resumoAcoesDoRastreio(rastreio);
    expect(r.acoes).toHaveLength(1);
    expect(r.acoes[0].categoria).toBe("endereco_nao_localizado");
  });
});

describe("acaoParaCategoria", () => {
  it("usa o rotulo canonico de EXCEPTION_LABELS", () => {
    expect(acaoParaCategoria("avaria").rotulo).toBe("Avaria na mercadoria");
    expect(acaoParaCategoria("avaria").destino).toBe("indenizacao");
  });
});
