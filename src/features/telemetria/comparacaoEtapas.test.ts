import { describe, expect, it } from "vitest";
import type { EventoNavegacaoBruto } from "./calcularIndicadores";
import { compararEtapas, eventosNaJanela, variacao } from "./comparacaoEtapas";
import type { MarcoNavegacao } from "./marcos";

const MARCO = "2026-12-07T12:00:00.000Z";
const MARCO_MS = Date.parse(MARCO);
const DIA = 24 * 60 * 60 * 1000;

function evento(
  tipo: string,
  metadata: Record<string, unknown>,
  criadoEm: string,
  usuario = "u1",
): EventoNavegacaoBruto {
  return { criadoEm, tipo, dispositivo: "computador", usuario, metadata };
}

function marco(extras: Partial<MarcoNavegacao> = {}): MarcoNavegacao {
  return {
    id: "m1",
    criadoEm: MARCO,
    tipo: "linha_de_base",
    etapa: "197",
    observacao: "",
    resumo: {
      pessoas: 1,
      telas: 1,
      eventosCelular: 0,
      eventosComputador: 1,
      voltar: 1,
      repeticaoDeClique: 0,
      erroDeCampo: 0,
      fluxosComEntrada: 1,
    },
    ...extras,
  };
}

describe("variacao", () => {
  it("calcula o percentual e assume sem base quando antes e zero", () => {
    expect(variacao(10, 5)).toEqual({ antes: 10, depois: 5, pct: -50 });
    expect(variacao(0, 4).pct).toBeNull();
  });
});

describe("eventosNaJanela", () => {
  it("inclui o inicio e exclui o fim", () => {
    const eventos = [
      evento("tela", { rota: "/a" }, new Date(MARCO_MS).toISOString()),
      evento("tela", { rota: "/b" }, new Date(MARCO_MS + DIA).toISOString()),
      evento("tela", { rota: "/c" }, new Date(MARCO_MS - DIA).toISOString()),
    ];
    const janela = eventosNaJanela(eventos, MARCO_MS, MARCO_MS + DIA);
    expect(janela.map((e) => e.metadata.rota)).toEqual(["/a"]);
  });
});

describe("compararEtapas", () => {
  it("compara a semana antes com a semana depois do marco", () => {
    const eventos = [
      evento("tela", { rota: "/coletas" }, new Date(MARCO_MS - 2 * DIA).toISOString()),
      evento("voltar", { rota: "/coletas", origem: "cabecalho" }, new Date(MARCO_MS - 2 * DIA).toISOString()),
      evento("voltar", { rota: "/coletas", origem: "gesto" }, new Date(MARCO_MS - 3 * DIA).toISOString()),
      evento("tela", { rota: "/coletas" }, new Date(MARCO_MS + 2 * DIA).toISOString()),
      evento("voltar", { rota: "/coletas", origem: "cabecalho" }, new Date(MARCO_MS + 2 * DIA).toISOString()),
    ];
    const [linha] = compararEtapas(eventos, [marco()]);
    expect(linha.etapa).toBe("197");
    expect(linha.antes.voltar).toBe(2);
    expect(linha.depois.voltar).toBe(1);
    expect(linha.eventosAntes).toBe(3);
    expect(linha.eventosDepois).toBe(2);
  });

  it("ignora marco sem etapa ou sem resumo", () => {
    const eventos = [evento("tela", { rota: "/coletas" }, new Date(MARCO_MS + DIA).toISOString())];
    expect(compararEtapas(eventos, [marco({ etapa: "" })])).toEqual([]);
    expect(compararEtapas(eventos, [marco({ resumo: null })])).toEqual([]);
  });

  it("usa o marco mais recente quando a etapa foi marcada duas vezes", () => {
    const eventos = [
      evento("tela", { rota: "/coletas" }, new Date(MARCO_MS - DIA).toISOString()),
    ];
    const antigo = marco({ id: "a", criadoEm: new Date(MARCO_MS - 10 * DIA).toISOString() });
    const recente = marco({ id: "b" });
    const comparacoes = compararEtapas(eventos, [recente, antigo]);
    expect(comparacoes).toHaveLength(1);
    expect(comparacoes[0].marcoEm).toBe(MARCO);
  });
});
