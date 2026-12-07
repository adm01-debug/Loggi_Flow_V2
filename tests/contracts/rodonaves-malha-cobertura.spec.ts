import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  extraiMalha,
  parametrosMalha,
} from "../../supabase/functions/_shared/rodonaves-coverage";

const EDGE = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

describe("parametros da malha", () => {
  it("manda endereco decomposto do destino", () => {
    const params = parametrosMalha(
      {
        zipCode: "80010010",
        city: "Curitiba",
        state: "PR",
        district: "Centro",
      },
      ["12345678000199"],
    );
    expect(params.DestinationZipCode).toBe("80010010");
    expect(params.DestinationCityName).toBe("Curitiba");
    expect(params.DestinationStateAbbreviation).toBe("PR");
    expect(params.DestinationDistrict).toBe("Centro");
    expect(params.CustomerTaxIdRegistrations).toBe("12345678000199");
  });

  it("omite os CNPJs quando nao ha nenhum", () => {
    const params = parametrosMalha(
      { zipCode: "80010010", city: "Curitiba", state: "PR", district: "" },
      [],
    );
    expect(params).not.toHaveProperty("CustomerTaxIdRegistrations");
  });
});

describe("leitura da malha", () => {
  const unidade = {
    Unit: { Code: "CTBA", Name: "Filial Curitiba" },
    IbgeCityCode: "4106902",
    Halls: [{ Code: "RCV", TypeUnity: "CTC" }],
  };

  it("le Unit.Code (nao UnitId) e devolve cobertura e halls", () => {
    const malha = extraiMalha(unidade);
    expect(malha.covered).toBe(true);
    expect(malha.unitCode).toBe("CTBA");
    expect(malha.unitName).toBe("Filial Curitiba");
    expect(malha.ibgeCityCode).toBe("4106902");
    expect(malha.halls).toHaveLength(1);
  });

  it("aceita resposta embrulhada em Data[]", () => {
    expect(extraiMalha({ Data: [unidade] }).unitCode).toBe("CTBA");
  });

  it("resposta vazia nao decide cobertura", () => {
    const malha = extraiMalha({ Data: [] });
    expect(malha.covered).toBeNull();
    expect(malha.halls).toEqual([]);
  });

  it("cobertura sem unidade mas com halls conta como atendida", () => {
    const malha = extraiMalha({ Halls: [{ Code: "RCV" }] });
    expect(malha.covered).toBe(true);
    expect(malha.unitCode).toBeNull();
  });
});

describe("acao check-coverage: contrato do edge", () => {
  it("usa o endpoint de halls com endereco, nao o antigo so com CEP", () => {
    expect(EDGE).toContain(
      "/api/v1/unittocity/getWithHallsByDestinationAddressAndCustomers",
    );
    const inicio = EDGE.indexOf("async function checkCoverage(");
    const corpo = EDGE.slice(inicio, EDGE.indexOf("\n}", inicio));
    expect(corpo).toContain("resolveAddressByZip(");
    expect(corpo).toContain("hallsByDestinationAddress(");
    expect(corpo).toContain("extraiMalha(");
  });

  it("o case passa os CNPJs consultados", () => {
    const inicio = EDGE.indexOf('case "check-coverage":');
    const bloco = EDGE.slice(inicio, EDGE.indexOf("break;", inicio));
    expect(bloco).toContain("cnpjsDaRequisicao(params)");
  });
});