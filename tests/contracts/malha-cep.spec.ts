// Malha de atendimento gravada em `malha_cep` (_shared/malhaCep.ts).
//
// O módulo só era exercitado pelo `deno test` do ci-nexus; o gate de cobertura
// do ci.yml roda vitest e não enxergava esse caminho. O que se mede aqui é o que
// a tabela aceita: faixa de um CEP só, nada é gravado quando a malha é
// indeterminada, e a leitura reconstrói o que foi gravado.
import { describe, expect, it } from "vitest";
import {
  coberturaDoRegistro,
  faixaDoCep,
  malhaVencida,
  registroDaMalha,
  unidadeDaMalha,
} from "../../supabase/functions/_shared/malhaCep.ts";

const cobertura = {
  covered: true,
  unitCode: "207",
  unitName: "Vila Guilherme",
  ibgeCityCode: "3550308",
  halls: ["HALL-1", "HALL-2"],
};

describe("malhaCep", () => {
  it("só aceita CEP de 8 dígitos", () => {
    expect(faixaDoCep("01310-100")).toBe("01310100");
    expect(faixaDoCep("123")).toBeNull();
    expect(faixaDoCep(null)).toBeNull();
    expect(faixaDoCep(undefined)).toBeNull();
  });

  it("usa o código de unidade devolvido pela API", () => {
    expect(unidadeDaMalha(cobertura)).toEqual({
      codigo: "207",
      nome: "Vila Guilherme",
    });
    expect(unidadeDaMalha({ ...cobertura, unitCode: null })).toBeNull();
  });

  it("grava faixa de um CEP só, com setor e halls, e marca o instante", () => {
    const registro = registroDaMalha({
      cep: "01310-100",
      cobertura,
      agora: new Date("2026-12-13T10:00:00.000Z"),
    });
    expect(registro).toMatchObject({
      cep_inicial: "01310100",
      cep_final: "01310100",
      setor: "HALL-1",
      halls: ["HALL-1", "HALL-2"],
      atendido: true,
      consultado_em: "2026-12-13T10:00:00.000Z",
    });
  });

  it("não grava CEP inválido nem malha indeterminada", () => {
    expect(registroDaMalha({ cep: "123", cobertura })).toBeNull();
    expect(
      registroDaMalha({
        cep: "01310100",
        cobertura: { ...cobertura, covered: null },
      }),
    ).toBeNull();
  });

  it("grava CEP não atendido sem setor", () => {
    const registro = registroDaMalha({
      cep: "99999999",
      cobertura: {
        covered: false,
        unitCode: null,
        unitName: null,
        ibgeCityCode: null,
        halls: [],
      },
      agora: new Date("2026-12-13T10:00:00.000Z"),
    });
    expect(registro?.atendido).toBe(false);
    expect(registro?.setor).toBeNull();
    expect(registro?.halls).toEqual([]);
  });

  it("descarta hall que não é texto", () => {
    const registro = registroDaMalha({
      cep: "01310100",
      cobertura: { ...cobertura, halls: [null, "  HALL-9  ", 42, ""] },
    });
    expect(registro?.halls).toEqual(["HALL-9"]);
    expect(registro?.setor).toBe("HALL-9");
  });

  it("vencida em 90 dias, com data ausente ou inválida", () => {
    const agora = new Date("2026-12-13T00:00:00.000Z");
    expect(malhaVencida("2026-10-01T00:00:00.000Z", agora)).toBe(false);
    expect(malhaVencida("2026-08-01T00:00:00.000Z", agora)).toBe(true);
    expect(malhaVencida(null, agora)).toBe(true);
    expect(malhaVencida("data-ruim", agora)).toBe(true);
  });

  it("reconstrói a cobertura a partir da linha gravada", () => {
    const reconstruida = coberturaDoRegistro(
      {
        cep_inicial: "01310100",
        setor: "HALL-1",
        halls: ["HALL-1"],
        codigo_ibge: "3550308",
        atendido: true,
      },
      { codigo: "207", nome: "Vila Guilherme" },
    );
    expect(reconstruida).toEqual({
      covered: true,
      unitCode: "207",
      unitName: "Vila Guilherme",
      ibgeCityCode: "3550308",
      halls: ["HALL-1"],
    });

    const semUnidade = coberturaDoRegistro(
      {
        cep_inicial: "99999999",
        setor: null,
        halls: null,
        codigo_ibge: null,
        atendido: false,
      },
      null,
    );
    expect(semUnidade.halls).toEqual([]);
    expect(semUnidade.unitCode).toBeNull();
  });
});