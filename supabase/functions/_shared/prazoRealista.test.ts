import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { describe, it } from "https://deno.land/std@0.224.0/testing/bdd.ts";

import {
  compararPrazo,
  fatorDeHalls,
  mediasPorDestino,
  ufDoEndereco,
} from "./prazoRealista.ts";

describe("ufDoEndereco", () => {
  it("pega a UF no fim do endereco", () => {
    assertEquals(ufDoEndereco("Rua A, 100 - Vila Guilherme, Sao Paulo - SP, 02040-000"), "SP");
    assertEquals(ufDoEndereco("Av. Paulista, 1000 - Bela Vista, Sao Paulo - SP"), "SP");
  });

  it("ignora sigla que nao e UF", () => {
    assertEquals(ufDoEndereco("Rua XPTO, 10 - Centro"), null);
    assertEquals(ufDoEndereco(null), null);
  });
});

describe("mediasPorDestino", () => {
  it("calcula media, mediana e atraso por UF", () => {
    const medias = mediasPorDestino([
      { endereco_entrega: "Rua A - SP", data_despacho: "2026-12-01", data_entrega_efetiva: "2026-12-04", previsao_entrega: "2026-12-03" },
      { endereco_entrega: "Rua B - SP", data_despacho: "2026-12-01", data_entrega_efetiva: "2026-12-03", previsao_entrega: "2026-12-03" },
      { endereco_entrega: "Rua C - MT", data_despacho: "2026-12-01", data_entrega_efetiva: "2026-12-10", previsao_entrega: "2026-12-06" },
    ]);

    const sp = medias.find((m) => m.uf === "SP")!;
    assertEquals(sp.amostra, 2);
    assertEquals(sp.mediaDias, 2.5);
    assertEquals(sp.medianaDias, 2.5);
    assertEquals(sp.atrasoMedio, 0.5);

    const mt = medias.find((m) => m.uf === "MT")!;
    assertEquals(mt.atrasoMedio, 4);
  });

  it("descarta entrega sem data efetiva", () => {
    assertEquals(
      mediasPorDestino([
        { endereco_entrega: "Rua A - SP", data_despacho: "2026-12-01", data_entrega_efetiva: null },
      ]),
      [],
    );
  });
});

describe("fatorDeHalls", () => {
  it("conta halls unicos alem do primeiro, com teto de 3", () => {
    assertEquals(fatorDeHalls(null), 0);
    assertEquals(fatorDeHalls(["D48"]), 0);
    assertEquals(fatorDeHalls(["D48", "HUB1"]), 1);
    assertEquals(fatorDeHalls(["D48", "HUB1", "HUB2", "HUB3", "HUB4", "HUB5"]), 3);
  });
});

describe("compararPrazo", () => {
  it("acusa cotacao otimista quando o real passa do cotado com halls", () => {
    const comparacao = compararPrazo(3, 6, ["D48", "HUB1"]);
    assertEquals(comparacao.prazoAjustado, 4);
    assertEquals(comparacao.diferenca, 2);
    assertEquals(comparacao.leitura, "otimista");
  });

  it("sem historico nao inventa leitura", () => {
    assertEquals(compararPrazo(3, null, []), {
      prazoAjustado: 3,
      diferenca: null,
      leitura: "sem_historico",
    });
  });
});
