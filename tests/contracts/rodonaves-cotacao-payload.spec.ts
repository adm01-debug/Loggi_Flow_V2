import { describe, expect, it } from "vitest";
import {
  CAMPOS_OBRIGATORIOS,
  camposObrigatoriosFaltando,
  cidadeDoItem,
  DIAS_AVISO_VENCIMENTO,
  diasAte,
  distanciaDaCotacao,
  envelopeLegado,
  coberturaBloqueiaCotacao,
  mensagemForaDeCobertura,
  montaSimulacaoCotacao,
  normalizaCityId,
  normalizaCep,
  normalizaPacks,
  prazoDoDestinatario,
  prazosPorTipo,
  resumoCotacao,
  tipoPorDocumento,
  validadeAVencer,
  validadeDaCotacao,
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
    }, undefined);
    expect(env).toEqual({
      Valor: 250,
      ValorFrete: 250,
      PrazoEntrega: 4,
      PrazoPF: 4,
      PrazoPJ: 4,
      PrazoDestinatario: undefined,
      AcrescimoPrazoDias: 0,
      ValidadeEm: undefined,
      DiasAteVencer: undefined,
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
/**
 * Etapa 045 do PLANO_TRANSPORTADORAS_200_ETAPAS: prazo total por tipo de
 * destinatario (PF/PJ) e validade da cotacao com aviso de vencimento.
 */
describe("cotacao Rodonaves - prazo PF/PJ e validade (etapa 045)", () => {
  const resposta = (item: Record<string, unknown>) => ({ Success: true, Data: [item] });

  it("usa DeliveryTime quando a RTE nao separa PF de PJ", () => {
    expect(prazosPorTipo(resposta({ DeliveryTime: 5 }))).toEqual({
      base: 5,
      pf: 5,
      pj: 5,
    });
  });

  it("le o prazo proprio de PF e de PJ", () => {
    const prazos = prazosPorTipo(
      resposta({ DeliveryTime: 3, DeliveryTimePF: 6, DeliveryTimePJ: 4 }),
    );
    expect(prazos).toEqual({ base: 3, pf: 6, pj: 4 });
  });

  it("acrescenta ao prazo base somente o tipo do destinatario", () => {
    const prazos = { base: 3, pf: 6, pj: 4 };
    expect(prazoDoDestinatario(prazos, "PF")).toEqual({
      tipo: "PF",
      dias: 6,
      acrescimoDias: 3,
    });
    expect(prazoDoDestinatario(prazos, "PJ")).toEqual({
      tipo: "PJ",
      dias: 4,
      acrescimoDias: 1,
    });
    expect(prazoDoDestinatario(prazos)).toEqual({
      tipo: undefined,
      dias: 3,
      acrescimoDias: 0,
    });
  });

  it("nao inventa acrescimo quando a resposta nao separa os prazos", () => {
    const prazo = prazoDoDestinatario(
      prazosPorTipo(resposta({ DeliveryTime: 7 })),
      "PF",
    );
    expect(prazo.dias).toBe(7);
    expect(prazo.acrescimoDias).toBe(0);
  });

  it("classifica CPF como PF, CNPJ como PJ e documento invalido como neutro", () => {
    expect(tipoPorDocumento("529.982.247-25")).toBe("PF");
    expect(tipoPorDocumento("11.222.333/0001-81")).toBe("PJ");
    expect(tipoPorDocumento("123")).toBeUndefined();
    expect(tipoPorDocumento(undefined)).toBeUndefined();
  });

  it("converte ExpirationDay (dias) em data ISO", () => {
    const base = new Date("2026-03-10T12:00:00.000Z");
    expect(validadeDaCotacao(resposta({ ExpirationDay: 10 }), base)).toBe(
      new Date("2026-03-20T12:00:00.000Z").toISOString(),
    );
  });

  it("aceita validade em dd/mm/aaaa e descarta texto invalido", () => {
    expect(
      validadeDaCotacao(resposta({ ExpirationDate: "25/12/2026" }))?.slice(0, 10),
    ).toBe("2026-12-25");
    expect(
      validadeDaCotacao(resposta({ ExpirationDate: "sem data" })),
    ).toBeUndefined();
  });

  it("nao devolve validade quando a resposta nao traz o campo", () => {
    expect(validadeDaCotacao(resposta({ DeliveryTime: 4 }))).toBeUndefined();
  });

  it("conta dias ate a validade e avisa a partir de dois dias antes", () => {
    const base = new Date("2026-03-10T00:00:00.000Z");
    expect(diasAte("2026-03-12T00:00:00.000Z", base)).toBe(2);
    expect(validadeAVencer("2026-03-12T00:00:00.000Z", base)).toBe(true);
    expect(validadeAVencer("2026-03-20T00:00:00.000Z", base)).toBe(false);
    expect(validadeAVencer("2026-03-09T00:00:00.000Z", base)).toBe(true);
    expect(diasAte(undefined, base)).toBeUndefined();
    expect(DIAS_AVISO_VENCIMENTO).toBe(2);
  });

  it("envelope legado devolve prazo do destinatario e validade", () => {
    const legado = envelopeLegado(
      resposta({
        FreightValue: "120,00",
        DeliveryTime: 3,
        DeliveryTimePF: 6,
        ExpirationDay: 4,
      }),
      "529.982.247-25",
    );
    expect(legado?.PrazoEntrega).toBe(6);
    expect(legado?.PrazoPF).toBe(6);
    expect(legado?.PrazoPJ).toBe(3);
    expect(legado?.PrazoDestinatario).toBe("PF");
    expect(legado?.AcrescimoPrazoDias).toBe(3);
    expect(legado?.ValidadeEm).toBeDefined();
    expect(legado?.DiasAteVencer).toBe(4);
  });
});
/**
 * Etapa 047 do PLANO_TRANSPORTADORAS_200_ETAPAS: distancia da rota devolvida
 * pela cotacao, base do custo por km.
 */
describe("cotacao Rodonaves - distancia da rota (etapa 047)", () => {
  const resposta = (item: Record<string, unknown>) => ({ Success: true, Data: [item] });

  it("le Distance da resposta", () => {
    expect(distanciaDaCotacao(resposta({ Distance: 812 }))).toBe(812);
  });

  it("aceita DistanceKm, TotalDistance e Km", () => {
    expect(distanciaDaCotacao(resposta({ DistanceKm: 120 }))).toBe(120);
    expect(distanciaDaCotacao(resposta({ TotalDistance: "450,5" }))).toBe(450.5);
    expect(distanciaDaCotacao(resposta({ Km: 90 }))).toBe(90);
  });

  it("nao devolve distancia quando o campo falta ou e invalido", () => {
    expect(distanciaDaCotacao(resposta({ DeliveryTime: 3 }))).toBeUndefined();
    expect(distanciaDaCotacao(resposta({ Distance: 0 }))).toBeUndefined();
    expect(distanciaDaCotacao(resposta({ Distance: "abc" }))).toBeUndefined();
    expect(distanciaDaCotacao(undefined)).toBeUndefined();
  });

  it("envelope legado leva DistanciaKm para a tela", () => {
    const legado = envelopeLegado(
      resposta({ FreightValue: "120,00", DeliveryTime: 4, Distance: 640 }),
    );
    expect(legado?.DistanciaKm).toBe(640);
  });
});
describe("etapa 048: cobertura do destino antes de cotar", () => {
  it("bloqueia a cotacao quando a malha responde que nao atende", () => {
    expect(coberturaBloqueiaCotacao({ zipCode: "66000000", covered: false })).toBe(true);
  });

  it("segue cotando quando o destino e atendido", () => {
    expect(coberturaBloqueiaCotacao({ zipCode: "66000000", covered: true })).toBe(false);
  });

  it("malha indisponivel nao bloqueia a cotacao", () => {
    expect(coberturaBloqueiaCotacao({ covered: null, reason: "COVERAGE_INDISPONIVEL" })).toBe(false);
  });

  it("ausencia de cobertura no payload nao bloqueia", () => {
    expect(coberturaBloqueiaCotacao(undefined)).toBe(false);
    expect(coberturaBloqueiaCotacao(null)).toBe(false);
  });

  it("mensagem cita o CEP normalizado", () => {
    expect(mensagemForaDeCobertura("66000-000")).toBe(
      "A Rodonaves não atende o CEP 66000000 — cote com outra transportadora",
    );
  });

  it("mensagem nao cita CEP invalido", () => {
    expect(mensagemForaDeCobertura("")).toBe(
      "A Rodonaves não atende este destino — cote com outra transportadora",
    );
    expect(mensagemForaDeCobertura("123")).toBe(
      "A Rodonaves não atende este destino — cote com outra transportadora",
    );
  });
});