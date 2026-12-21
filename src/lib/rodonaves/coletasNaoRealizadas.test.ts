import { describe, expect, it } from "vitest";
import {
  coletasNaoRealizadas,
  coletaRecebida,
  mensagemDoAlerta,
  mensagemParaTransportadora,
  prazoDaColeta,
  type ColetaParaAlerta,
} from "./coletasNaoRealizadas";

const base: ColetaParaAlerta = {
  id: "c1",
  numero_coleta: "COL-001",
  status: "solicitada",
  data_prevista_coleta: "2026-12-12T10:00:00",
  tipo_baixa: null,
};

const HOJE_19H = new Date("2026-12-12T19:00:00");
const HOJE_17H = new Date("2026-12-12T17:00:00");

describe("coletasNaoRealizadas", () => {
  it("alerta a coleta do dia sem baixa depois do expediente", () => {
    const alertas = coletasNaoRealizadas([base], HOJE_19H);
    expect(alertas).toHaveLength(1);
    expect(alertas[0].numero_coleta).toBe("COL-001");
    expect(alertas[0].horas_de_atraso).toBe(1);
  });

  it("nao alerta antes do fim do expediente", () => {
    expect(coletasNaoRealizadas([base], HOJE_17H)).toEqual([]);
  });

  it("nao alerta quando a baixa de recebida chegou", () => {
    expect(
      coletasNaoRealizadas([{ ...base, tipo_baixa: "204" }], HOJE_19H),
    ).toEqual([]);
    expect(
      coletasNaoRealizadas([{ ...base, status: "em_transito" }], HOJE_19H),
    ).toEqual([]);
  });

  it("ignora coleta de outro dia", () => {
    expect(
      coletasNaoRealizadas([{ ...base, data_prevista_coleta: "2026-12-11T10:00:00" }], HOJE_19H),
    ).toEqual([]);
  });

  it("ignora data invalida e nula", () => {
    expect(coletasNaoRealizadas([{ ...base, data_prevista_coleta: "xx" }], HOJE_19H)).toEqual([]);
    expect(coletasNaoRealizadas([{ ...base, data_prevista_coleta: null }], HOJE_19H)).toEqual([]);
  });

  it("ordena pelo maior atraso", () => {
    const alertas = coletasNaoRealizadas(
      [
        { ...base, id: "b", numero_coleta: "COL-B", data_prevista_coleta: "2026-12-12T18:30:00" },
        { ...base, id: "a", numero_coleta: "COL-A", data_prevista_coleta: "2026-12-12T08:00:00" },
      ],
      HOJE_19H,
    );
    expect(alertas.map((a) => a.numero_coleta)).toEqual(["COL-A", "COL-B"]);
  });
});

describe("prazoDaColeta", () => {
  it("usa o fim do expediente do dia previsto", () => {
    expect(prazoDaColeta("2026-12-12T10:00:00")?.getHours()).toBe(18);
    expect(prazoDaColeta("xx")).toBeNull();
  });
});

describe("coletaRecebida", () => {
  it("aceita baixa 204 e 0", () => {
    expect(coletaRecebida({ ...base, tipo_baixa: "204" })).toBe(true);
    expect(coletaRecebida({ ...base, tipo_baixa: "0" })).toBe(true);
    expect(coletaRecebida({ ...base, tipo_baixa: "13" })).toBe(false);
  });
});

describe("mensagemDoAlerta", () => {
  it("cita o numero da coleta", () => {
    const alerta = coletasNaoRealizadas([base], HOJE_19H)[0];
    expect(mensagemDoAlerta(alerta)).toContain("COL-001");
  });
});

describe("mensagemParaTransportadora", () => {
  it("lista as coletas do dia com a hora prevista", () => {
    expect(
      mensagemParaTransportadora([
        {
          id: "1",
          numero_coleta: "COL-1",
          data_prevista_coleta: "2026-12-12T08:30:00",
          horas_de_atraso: 3,
        },
        {
          id: "2",
          numero_coleta: "COL-2",
          data_prevista_coleta: "2026-12-12T14:00:00",
          horas_de_atraso: 1,
        },
      ]),
    ).toBe(
      "📦 *Loggi Flow - Coleta não realizada*\n\n" +
        "2 coletas previstas para hoje ainda não foram registradas como recebidas:\n\n" +
        "• COL-1 08:30\n• COL-2 14:00\n\nPodem confirmar a coleta?",
    );
  });

  it("usa o singular e devolve null sem alerta", () => {
    const texto = mensagemParaTransportadora([
      {
        id: "1",
        numero_coleta: "COL-9",
        data_prevista_coleta: "2026-12-12T09:00:00",
        horas_de_atraso: 2,
      },
    ]);
    expect(texto).toContain("1 coleta prevista");
    expect(mensagemParaTransportadora([])).toBeNull();
  });
});
