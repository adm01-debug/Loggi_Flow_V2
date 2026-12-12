import { describe, expect, it } from "vitest";
import {
  entregaAfetada,
  identificadoresAfetados,
  janelaDoMes,
  mesValido,
  proximoMes,
} from "../../../supabase/functions/_shared/rodonaves-batch";

describe("identificadoresAfetados", () => {
  it("coleciona protocolo, CT-e (com e sem zeros) e NF só com dígitos", () => {
    const afetados = identificadoresAfetados([
      { cte: "000123", protocolo: "RTE-1", nf: "NF-000456" },
      { cte: "ABC987", protocolo: null, nf: null },
    ]);
    expect([...afetados.protocolos]).toEqual(["RTE-1"]);
    expect(afetados.ctes.has("000123")).toBe(true);
    expect(afetados.ctes.has("123")).toBe(true);
    expect(afetados.ctes.has("ABC987")).toBe(true);
    expect(afetados.nfs.has("456")).toBe(true);
  });
});

describe("entregaAfetada", () => {
  const afetados = identificadoresAfetados([
    { nf: "000456", protocolo: "RTE-1", cte: "000123" },
  ]);

  it("reconhece a entrega pela NF, mesmo com zeros à esquerda", () => {
    expect(entregaAfetada({ nfRemessa: "456" }, afetados)).toBe(true);
    expect(entregaAfetada({ nfRemessa: "000456" }, afetados)).toBe(true);
  });

  it("reconhece a entrega pelo código de rastreamento (protocolo ou CT-e)", () => {
    expect(entregaAfetada({ codigoRastreamento: "RTE-1" }, afetados)).toBe(true);
    expect(entregaAfetada({ codigoRastreamento: "123" }, afetados)).toBe(true);
  });

  it("não afeta entrega de outro frete nem entrega sem identificador", () => {
    expect(entregaAfetada({ nfRemessa: "999" }, afetados)).toBe(false);
    expect(entregaAfetada({ nfRemessa: null }, afetados)).toBe(false);
    expect(entregaAfetada({}, afetados)).toBe(false);
  });
});

describe("mesValido", () => {
  it("aceita AAAA-MM e recusa o resto", () => {
    expect(mesValido("2022-10")).toBe("2022-10");
    expect(mesValido(" 2024-01 ")).toBe("2024-01");
    expect(mesValido("2024-13")).toBeNull();
    expect(mesValido("2024-1")).toBeNull();
    expect(mesValido(null)).toBeNull();
  });
});

describe("janelaDoMes", () => {
  it("cobre o mês inteiro, inclusive o último dia", () => {
    expect(janelaDoMes("2024-02")).toEqual({
      inicio: "2024-02-01",
      fim: "2024-02-29",
    });
    expect(janelaDoMes("2023-02")).toEqual({
      inicio: "2023-02-01",
      fim: "2023-02-28",
    });
    expect(janelaDoMes("2024-12")).toEqual({
      inicio: "2024-12-01",
      fim: "2024-12-31",
    });
    expect(janelaDoMes("2024-13")).toBeNull();
  });
});

describe("proximoMes", () => {
  it("avança mês e ano corretamente", () => {
    expect(proximoMes("2022-10")).toBe("2022-11");
    expect(proximoMes("2022-12")).toBe("2023-01");
    expect(proximoMes("2024-09")).toBe("2024-10");
    expect(proximoMes("2024-99")).toBeNull();
  });
});
