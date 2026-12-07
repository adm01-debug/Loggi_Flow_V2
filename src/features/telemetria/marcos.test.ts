import { describe, expect, it, vi } from "vitest";
import type { IndicadoresCalculados } from "./calcularIndicadores";
import { paraMarco, registrarLinhaDeBase, resumirLinhaDeBase } from "./marcos";

const enviar = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/telemetria", () => ({ enviarTelemetria: (...args: unknown[]) => enviar(...args) }));

const VAZIO: IndicadoresCalculados = {
  voltarPorTela: [],
  abandonoPorEtapa: [],
  tempoPrimeiraAcao: [],
  repeticaoDeClique: [],
  erroPorCampo: [],
  conclusaoPorFluxo: [],
  porDispositivo: {
    celular: { eventos: 0, pessoas: 0, telas: 0 },
    computador: { eventos: 0, pessoas: 0, telas: 0 },
  },
};

function comDados(): IndicadoresCalculados {
  return {
    ...VAZIO,
    voltarPorTela: [
      { tela: "/coletas", origem: "cabecalho", total: 7, pessoas: 3 },
      { tela: "/despachos", origem: "barra", total: 2, pessoas: 2 },
    ],
    repeticaoDeClique: [
      { tela: "/coletas", elemento: "button", rotulo: "Salvar", repeticoes: 4, pessoas: 2 },
    ],
    erroPorCampo: [{ fluxo: "coleta", campo: "destinatario", erros: 3, pessoas: 2 }],
    conclusaoPorFluxo: [
      { fluxo: "coleta", entraram: 4, concluiram: 1 },
      { fluxo: "conciliacao", entraram: 0, concluiram: 0 },
    ],
    porDispositivo: {
      celular: { eventos: 11, pessoas: 3, telas: 5 },
      computador: { eventos: 9, pessoas: 4, telas: 6 },
    },
  };
}

describe("resumirLinhaDeBase", () => {
  it("fecha os numeros da semana em um retrato", () => {
    expect(resumirLinhaDeBase(comDados())).toEqual({
      pessoas: 7,
      telas: 6,
      eventosCelular: 11,
      eventosComputador: 9,
      voltar: 9,
      repeticaoDeClique: 4,
      erroDeCampo: 3,
      fluxosComEntrada: 1,
    });
  });

  it("nao inventa numero quando nao ha evento", () => {
    expect(resumirLinhaDeBase(VAZIO).pessoas).toBe(0);
    expect(resumirLinhaDeBase(VAZIO).fluxosComEntrada).toBe(0);
  });
});

describe("paraMarco", () => {
  it("le o resumo gravado e tolera metadata incompleta", () => {
    const marco = paraMarco({
      id: "m1",
      created_at: "2026-12-07T10:00:00.000Z",
      metadata: { tipo: "linha_de_base", etapa: "197", observacao: "inicio", resumo: { pessoas: 7 } },
    });
    expect(marco.etapa).toBe("197");
    expect(marco.observacao).toBe("inicio");
    expect(marco.resumo?.pessoas).toBe(7);
    expect(marco.resumo?.voltar).toBe(0);
  });

  it("trata metadata ausente como marco sem resumo", () => {
    const marco = paraMarco({ id: "m2", created_at: null, metadata: null });
    expect(marco.criadoEm).toBe("");
    expect(marco.resumo).toBeNull();
    expect(marco.tipo).toBe("linha_de_base");
  });
});

describe("registrarLinhaDeBase", () => {
  it("grava no canal de navegacao com etapa, observacao e resumo", async () => {
    enviar.mockClear();
    const resumo = resumirLinhaDeBase(comDados());
    await registrarLinhaDeBase(resumo, "197", "antes das mudancas", "u-1");

    expect(enviar).toHaveBeenCalledTimes(1);
    const [log, userId] = enviar.mock.calls[0];
    expect(userId).toBe("u-1");
    expect(log.category).toBe("navegacao");
    expect(log.message).toBe("marco");
    expect(log.metadata.tipo).toBe("linha_de_base");
    expect(log.metadata.etapa).toBe("197");
    expect(log.metadata.observacao).toBe("antes das mudancas");
    expect(log.metadata.resumo.pessoas).toBe(7);
  });
});
