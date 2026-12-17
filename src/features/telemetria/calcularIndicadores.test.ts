import { describe, expect, it, vi } from "vitest";
import {
  calcularIndicadores,
  eventosEntre,
  type EventoNavegacaoBruto,
} from "./calcularIndicadores";
import type { Fluxo } from "./indicadores";

const AGORA = new Date("2026-12-07T12:00:00.000Z").getTime();

const FLUXOS_TESTE: Fluxo[] = [
  { id: "coleta", titulo: "Coleta", etapas: ["/coletas", "/coletas/1", "/despachos"] },
];

function evento(
  tipo: string,
  metadata: Record<string, unknown>,
  extras: Partial<EventoNavegacaoBruto> = {},
): EventoNavegacaoBruto {
  return {
    criadoEm: new Date(AGORA).toISOString(),
    tipo,
    dispositivo: "computador",
    usuario: "u1",
    metadata,
    ...extras,
  };
}

describe("calcularIndicadores", () => {
  it("agrupa o Voltar por tela e controle, do maior para o menor", () => {
    const eventos = [
      evento("voltar", { rota: "/coletas", origem: "cabecalho" }),
      evento("voltar", { rota: "/coletas", origem: "cabecalho" }, { usuario: "u2" }),
      evento("voltar", { rota: "/coletas", origem: "gesto" }),
      evento("voltar", { rota: "/despachos", origem: "barra" }),
      evento("tela", { rota: "/coletas" }),
    ];
    const calc = calcularIndicadores(eventos, FLUXOS_TESTE);
    expect(calc.voltarPorTela[0]).toEqual({
      tela: "/coletas",
      origem: "cabecalho",
      total: 2,
      pessoas: 2,
    });
    expect(calc.voltarPorTela).toHaveLength(3);
  });

  it("mede abandono e conclusao de cada fluxo pelas telas visitadas", () => {
    const eventos = [
      evento("tela", { rota: "/coletas" }),
      evento("tela", { rota: "/coletas/1" }),
      evento("tela", { rota: "/despachos" }),
      evento("tela", { rota: "/coletas" }, { usuario: "u2" }),
    ];
    const calc = calcularIndicadores(eventos, FLUXOS_TESTE);
    expect(calc.conclusaoPorFluxo).toEqual([
      { fluxo: "coleta", entraram: 2, concluiram: 1 },
    ]);
    expect(calc.abandonoPorEtapa).toEqual([
      { fluxo: "coleta", etapa: 1, tela: "/coletas", chegaram: 2, avancaram: 1, abandonoPct: 50 },
      { fluxo: "coleta", etapa: 2, tela: "/coletas/1", chegaram: 1, avancaram: 1, abandonoPct: 0 },
      { fluxo: "coleta", etapa: 3, tela: "/despachos", chegaram: 1, avancaram: 0, abandonoPct: 0 },
    ]);
  });

  it("conta repeticao de clique e erro por campo", () => {
    const eventos = [
      evento("acao", { rota: "/coletas", elemento: "button#salvar", texto: "Salvar", repetiu: true }),
      evento("acao", { rota: "/coletas", elemento: "button#salvar", texto: "Salvar", repetiu: true }, { usuario: "u2" }),
      evento("acao", { rota: "/coletas", elemento: "button#salvar", texto: "Salvar", repetiu: false }),
      evento("formulario", { fluxo: "coleta", campo: "destinatario" }),
      evento("formulario", { fluxo: "coleta", campo: "destinatario" }, { usuario: "u2" }),
    ];
    const calc = calcularIndicadores(eventos, FLUXOS_TESTE);
    expect(calc.repeticaoDeClique).toEqual([
      { tela: "/coletas", elemento: "button#salvar", rotulo: "Salvar", repeticoes: 2, pessoas: 2 },
    ]);
    expect(calc.erroPorCampo).toEqual([
      { fluxo: "coleta", campo: "destinatario", erros: 2, pessoas: 2 },
    ]);
  });

  it("calcula o tempo ate a primeira acao e descarta o que passa de 5 minutos", () => {
    const eventos = [
      evento("tela", { rota: "/coletas" }),
      evento("acao", { rota: "/coletas", elemento: "button", texto: "Filtrar", repetiu: false }, {
        criadoEm: new Date(AGORA + 4000).toISOString(),
      }),
      evento("tela", { rota: "/despachos" }, { usuario: "u2" }),
      evento("acao", { rota: "/despachos", elemento: "button", texto: "Exportar", repetiu: false }, {
        criadoEm: new Date(AGORA + 10 * 60 * 1000).toISOString(),
        usuario: "u2",
      }),
    ];
    const calc = calcularIndicadores(eventos, FLUXOS_TESTE);
    expect(calc.tempoPrimeiraAcao).toEqual([
      { tela: "/coletas", pessoas: 1, mediaSegundos: 4 },
    ]);
  });

  it("separa celular de computador no resumo por dispositivo", () => {
    const eventos = [
      evento("tela", { rota: "/coletas" }, { dispositivo: "celular" }),
      evento("tela", { rota: "/despachos" }, { dispositivo: "celular", usuario: "u2" }),
      evento("tela", { rota: "/coletas" }),
    ];
    const calc = calcularIndicadores(eventos, FLUXOS_TESTE);
    expect(calc.porDispositivo.celular).toEqual({ eventos: 2, pessoas: 2, telas: 2 });
    expect(calc.porDispositivo.computador).toEqual({ eventos: 1, pessoas: 1, telas: 1 });
  });
});

describe("eventosEntre", () => {
  it("recorta as duas janelas semanais sem se sobrepor", () => {
    vi.useFakeTimers();
    vi.setSystemTime(AGORA);
    const dia = 24 * 60 * 60 * 1000;
    const eventos = [
      evento("tela", { rota: "/hoje" }, { criadoEm: new Date(AGORA - dia).toISOString() }),
      evento("tela", { rota: "/ontem" }, { criadoEm: new Date(AGORA - 8 * dia).toISOString() }),
      evento("tela", { rota: "/velho" }, { criadoEm: new Date(AGORA - 20 * dia).toISOString() }),
    ];
    expect(eventosEntre(eventos, 0, 7).map((e) => e.metadata.rota)).toEqual(["/hoje"]);
    expect(eventosEntre(eventos, 7, 14).map((e) => e.metadata.rota)).toEqual(["/ontem"]);
    vi.useRealTimers();
  });
});
