import { assertEquals } from "jsr:@std/assert@1";
import {
  coberturaDoRegistro,
  faixaDoCep,
  malhaVencida,
  registroDaMalha,
  unidadeDaMalha,
} from "./malhaCep.ts";

const cobertura = {
  covered: true,
  unitCode: "207",
  unitName: "Vila Guilherme",
  ibgeCityCode: "3550308",
  halls: ["HALL-1", "HALL-2"],
};

Deno.test("faixaDoCep so aceita 8 digitos", () => {
  assertEquals(faixaDoCep("01310-100"), "01310100");
  assertEquals(faixaDoCep("123"), null);
  assertEquals(faixaDoCep(null), null);
});

Deno.test("unidadeDaMalha usa o codigo devolvido pela API", () => {
  assertEquals(unidadeDaMalha(cobertura), { codigo: "207", nome: "Vila Guilherme" });
  assertEquals(unidadeDaMalha({ ...cobertura, unitCode: null }), null);
});

Deno.test("registroDaMalha grava faixa de um CEP com setor e halls", () => {
  const r = registroDaMalha({
    cep: "01310-100",
    cobertura,
    agora: new Date("2026-12-13T10:00:00.000Z"),
  });
  assertEquals(r?.cep_inicial, "01310100");
  assertEquals(r?.cep_final, "01310100");
  assertEquals(r?.setor, "HALL-1");
  assertEquals(r?.halls, ["HALL-1", "HALL-2"]);
  assertEquals(r?.atendido, true);
  assertEquals(r?.consultado_em, "2026-12-13T10:00:00.000Z");
});

Deno.test("registroDaMalha nao grava CEP invalido nem malha indeterminada", () => {
  assertEquals(registroDaMalha({ cep: "123", cobertura }), null);
  assertEquals(
    registroDaMalha({ cep: "01310100", cobertura: { ...cobertura, covered: null } }),
    null,
  );
});

Deno.test("registroDaMalha grava CEP nao atendido", () => {
  const r = registroDaMalha({
    cep: "99999999",
    cobertura: { covered: false, unitCode: null, unitName: null, ibgeCityCode: null, halls: [] },
    agora: new Date("2026-12-13T10:00:00.000Z"),
  });
  assertEquals(r?.atendido, false);
});

Deno.test("malhaVencida respeita 90 dias", () => {
  const agora = new Date("2026-12-13T00:00:00.000Z");
  assertEquals(malhaVencida("2026-10-01T00:00:00.000Z", agora), false);
  assertEquals(malhaVencida("2026-08-01T00:00:00.000Z", agora), true);
  assertEquals(malhaVencida(null, agora), true);
  assertEquals(malhaVencida("data-ruim", agora), true);
});

Deno.test("coberturaDoRegistro reconstroi o que foi gravado", () => {
  const c = coberturaDoRegistro(
    {
      cep_inicial: "01310100",
      setor: "HALL-1",
      halls: ["HALL-1"],
      codigo_ibge: "3550308",
      atendido: true,
    },
    { codigo: "207", nome: "Vila Guilherme" },
  );
  assertEquals(c.covered, true);
  assertEquals(c.unitCode, "207");
  assertEquals(c.halls, ["HALL-1"]);
});
