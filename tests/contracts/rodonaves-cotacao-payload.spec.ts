import { describe, expect, it } from "vitest";
import {
  CAMPOS_OBRIGATORIOS,
  camposObrigatoriosFaltando,
  cidadeDoItem,
  envelopeLegado,
  montaSimulacaoCotacao,
  normalizaCityId,
  normalizaCep,
  normalizaPacks,
  resumoCotacao,
} from "../../supabase/functions/_shared/rodonaves-quotation";

/**
 * Spec gravado do quotation gateway em produção
 * (https://quotation-apigateway.rte.com.br/quotation-api.quotation/docs/v1/swagger.json,
 * versão 1.33.26.0) — etapa 001 do plano de transportadoras.
 */
const SPEC = {
  // versao lida do spec em producao: 1.33.26.0
  versao: "quotation-1-33",
  request: [
    "OriginZipCode",
    "OriginCityId",
    "DestinationZipCode",
    "DestinationCityId",
    "TotalWeight",
    "EletronicInvoiceValue",
    "CustomerTaxIdRegistration",
  ],
  response: "PagedBaseResponse[MyQuotationResponse]",
} as const;

describe("cotacao Rodonaves — corpo da simulacao v3", () => {
  const base = {
    cepOrigem: "14010-000",
    cepDestino: "80010010",
    peso: 19.5,
    volumes: 2,
    valorMercadoria: 1500.4,
    cnpjRemetente: "12.345.678/0001-90",
    originCityId: 8997,
    destinationCityId: { CityId: 4123 },
  };

  it("manda os campos que a API v3 exige, com o nome do spec", () => {
    const body = montaSimulacaoCotacao(base);
    expect(body).toBeDefined();
    const campos = body as unknown as Record<string, unknown>;
    expect(campos.OriginZipCode).toBe("14010000");
    expect(campos.DestinationZipCode).toBe("80010010");
    expect(campos.OriginCityId).toBe(8997);
    expect(campos.DestinationCityId).toBe(4123);
    expect(campos.TotalWeight).toBe(19.5);
    expect(campos.EletronicInvoiceValue).toBe(1500.4);
    expect(campos.CustomerTaxIdRegistration).toBe("12345678000190");
    expect(campos.TotalPackages).toBe(2);
    expect(campos.Packs).toEqual([]);
  });

  it("cobre todo campo obrigatorio do spec gravado", () => {
    expect([...CAMPOS_OBRIGATORIOS]).toEqual([...SPEC.request]);
    const body = montaSimulacaoCotacao(base);
    expect(body).toBeDefined();
    expect(camposObrigatoriosFaltando(body!)).toEqual([]);
  });

  it("sem id de cidade nao monta corpo (a API devolve 400 sem CityId)", () => {
    expect(
      montaSimulacaoCotacao({ ...base, originCityId: undefined }),
    ).toBeUndefined();
    expect(
      montaSimulacaoCotacao({ ...base, destinationCityId: "abc" }),
    ).toBeUndefined();
  });

  it("sem CNPJ valido omite o campo em vez de mandar string vazia", () => {
    const body = montaSimulacaoCotacao({ ...base, cnpjRemetente: "123" });
    expect(body).toBeDefined();
    expect(body!.CustomerTaxIdRegistration).toBeUndefined();
    expect(camposObrigatoriosFaltando(body!)).toEqual([
      "CustomerTaxIdRegistration",
    ]);
  });

  it("preserva as dimensoes quando o formulario informa pacotes", () => {
    const body = montaSimulacaoCotacao({
      ...base,
      packs: [
        { amountPackages: 2, weight: 10, length: 40, height: 20, width: 30 },
        { Weight: 0 },
      ],
    });
    expect(body!.Packs).toEqual([
      { AmountPackages: 2, Weight: 10, Length: 40, Height: 20, Width: 30 },
    ]);
  });
});

describe("cotacao Rodonaves — normalizadores", () => {
  it("normaliza CEP com mascara e descarta o resto", () => {
    expect(normalizaCep("14010-000")).toBe("14010000");
    expect(normalizaCep(null)).toBe("");
  });

  it("normaliza id de cidade aceitando numero, texto e objeto", () => {
    expect(normalizaCityId(8997)).toBe(8997);
    expect(normalizaCityId("8997")).toBe(8997);
    expect(normalizaCityId({ CityId: 42 })).toBe(42);
    expect(normalizaCityId(0)).toBeUndefined();
  });

  it("bloqueia o CityId generico 99999 que a API devolve sem cidade", () => {
    expect(normalizaCityId(99999)).toBeUndefined();
    expect(normalizaCityId("99999")).toBeUndefined();
    expect(normalizaCityId({ CityId: 99999 })).toBeUndefined();
  });

  it("extrai cidade e UF da busca por CEP nos dois formatos de campo", () => {
    expect(
      cidadeDoItem({ CityName: "Curitiba", StateAbbreviation: "pr" }),
    ).toEqual({ cidade: "Curitiba", uf: "PR" });
    expect(cidadeDoItem({ City: "Recife", StateCode: "PE" })).toEqual({
      cidade: "Recife",
      uf: "PE",
    });
  });

  it("não grava no cache quando cidade ou UF não vieram", () => {
    expect(cidadeDoItem({ CityName: "Curitiba" })).toBeUndefined();
    expect(cidadeDoItem({ CityName: "Curitiba", StateAbbreviation: "PAR" }))
      .toBeUndefined();
    expect(cidadeDoItem({ StateAbbreviation: "PR" })).toBeUndefined();
    expect(cidadeDoItem(null)).toBeUndefined();
    expect(cidadeDoItem("Curitiba")).toBeUndefined();
  });

  it("descarta pacote sem peso positivo", () => {
    expect(normalizaPacks([{ Weight: -1 }])).toEqual([]);
    expect(normalizaPacks(undefined)).toEqual([]);
  });
});

describe("cotacao Rodonaves — envelope legado da resposta", () => {
  it("devolve Valor/ValorFrete/PrazoEntrega para a tela de cotacao", () => {
    const env = envelopeLegado({
      Data: [{ ProtocolId: 55, FreightValue: "250,00", DeliveryTime: 4 }],
    });
    expect(env).toEqual({
      Valor: 250,
      ValorFrete: 250,
      PrazoEntrega: 4,
      Protocolo: 55,
    });
  });

  it("aplica o desconto informado no Valor", () => {
    const env = envelopeLegado({
      Data: [{ FreightValue: "100.00", Discount: "10.00" }],
    });
    expect(env?.Valor).toBe(90);
    expect(env?.ValorFrete).toBe(100);
  });

  it("sem frete na resposta nao inventa envelope", () => {
    expect(envelopeLegado({ Data: [] })).toBeUndefined();
    expect(envelopeLegado(undefined)).toBeUndefined();
  });
});

describe("cotacao Rodonaves — leitura da resposta gravada", () => {
  it("extrai protocolo e frete de Data[] do spec 1.33.26.0", () => {
    const resposta = {
      Data: [{ ProtocolId: 1234, FreightValue: "1.234,56", Status: "Ok" }],
      AmountPages: 1,
      TotalRegisters: 1,
    };
    expect(SPEC.response).toBe("PagedBaseResponse[MyQuotationResponse]");
    expect(resumoCotacao(resposta)).toEqual({
      protocolo: 1234,
      frete: 1234.56,
      prazoDias: undefined,
    });
  });

  it("extrai prazo quando a resposta traz DeliveryTime", () => {
    const resposta = {
      Data: [{ ProtocolId: 7, FreightValue: "99.90", DeliveryTime: 3 }],
    };
    expect(resumoCotacao(resposta)).toEqual({
      protocolo: 7,
      frete: 99.9,
      prazoDias: 3,
    });
  });

  it("resposta 204 (sem corpo) devolve vazio", () => {
    expect(resumoCotacao(undefined)).toEqual({});
  });
});