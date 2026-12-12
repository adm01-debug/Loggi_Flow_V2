import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { describe, it } from "https://deno.land/std@0.224.0/testing/bdd.ts";

import {
  bloqueioDaCotacao,
  resumoDaMalha,
  ufDoCep,
} from "./coberturaEstados.ts";

describe("ufDoCep", () => {
  it("le a UF pelo prefixo do CEP", () => {
    assertEquals(ufDoCep("01310-100"), "SP");
    assertEquals(ufDoCep("20040020"), "RJ");
    assertEquals(ufDoCep("30130010"), "MG");
    assertEquals(ufDoCep("90010150"), "RS");
    assertEquals(ufDoCep("80010000"), "PR");
  });

  it("resolve a faixa estreita do DF antes de GO", () => {
    assertEquals(ufDoCep("70040010"), "DF");
    assertEquals(ufDoCep("74000000"), "GO");
  });

  it("ignora CEP incompleto", () => {
    assertEquals(ufDoCep("0131"), null);
    assertEquals(ufDoCep(""), null);
  });
});

describe("resumoDaMalha", () => {
  const hoje = new Date("2026-12-13T12:00:00.000Z");

  it("separa UFs atendidas das nao atendidas", () => {
    const resumo = resumoDaMalha(
      [
        { atendido: true, cep_inicial: "01000000", consultado_em: "2026-12-10T00:00:00.000Z" },
        { atendido: false, cep_inicial: "78000000", consultado_em: "2026-12-10T00:00:00.000Z" },
      ],
      hoje,
    );
    assertEquals(resumo.atendidas, ["SP"]);
    assertEquals(resumo.naoAtendidas, ["MT"]);
    assertEquals(resumo.faixas, 2);
    assertEquals(resumo.precisaRevisao, false);
  });

  it("pede revisao quando a consulta passou de 30 dias ou nao tem data", () => {
    const resumo = resumoDaMalha(
      [
        { atendido: true, cep_inicial: "01000000", consultado_em: "2026-09-01T00:00:00.000Z" },
        { atendido: true, cep_inicial: "20000000", consultado_em: null },
      ],
      hoje,
    );
    assertEquals(resumo.faixasVencidas, 2);
    assertEquals(resumo.precisaRevisao, true);
  });
});

describe("bloqueioDaCotacao", () => {
  it("bloqueia destino fora da malha com mensagem util", () => {
    assertEquals(
      bloqueioDaCotacao({ covered: false }, "78010-000"),
      "A Rodonaves nao atende o CEP 78010000 (MT) — cotar com outra transportadora.",
    );
  });

  it("nao bloqueia quando atende", () => {
    assertEquals(bloqueioDaCotacao({ covered: true }, "01310100"), null);
  });

  it("nao bloqueia quando a API nao respondeu", () => {
    assertEquals(bloqueioDaCotacao({ covered: null }, "01310100"), null);
    assertEquals(bloqueioDaCotacao(null, "01310100"), null);
  });
});
