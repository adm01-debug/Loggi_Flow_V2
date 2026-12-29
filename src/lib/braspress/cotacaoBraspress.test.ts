import { describe, expect, it } from "vitest";
import {
  montarPayloadCotacao,
  normalizarRespostaCotacao,
  pesoTaxavel,
  pesoCubado,
  type CotacaoBraspressInput,
  validadeEmIso,
} from "./cotacaoBraspress";

const CNPJ_VALIDO = "11222333000181";
const CPF_VALIDO = "11144477735";

const base: CotacaoBraspressInput = {
  cepOrigem: "02012-020",
  cepDestino: "50030230",
  cnpjRemetente: CNPJ_VALIDO,
  documentoDestinatario: CPF_VALIDO,
  pesoKg: 12,
  volumes: 2,
  valorMercadoria: 1500,
  medidas: { comprimentoCm: 40, larguraCm: 30, alturaCm: 20 },
  tipoFrete: 1,
  modal: "R",
  fatorCubagem: 300,
};

describe("montarPayloadCotacao", () => {
  it("manda documento e CEP como string de dígitos e cubagem em metros", () => {
    const resultado = montarPayloadCotacao(base);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.payload).toMatchObject({
      cepOrigem: "02012020",
      cepDestino: "50030230",
      cnpjRemetente: CNPJ_VALIDO,
      cnpjDestinatario: CPF_VALIDO,
      volumes: 2,
      tipoFrete: "1",
      modal: "R",
    });
    expect(resultado.payload.cubagem).toEqual([
      { comprimento: 0.4, largura: 0.3, altura: 0.2, volumes: 2 },
    ]);
  });

  it("aceita CNPJ como destinatário (PJ) e tipo de frete consignado", () => {
    const resultado = montarPayloadCotacao({
      ...base,
      documentoDestinatario: CNPJ_VALIDO,
      tipoFrete: 3,
    });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.payload.tipoFrete).toBe("3");
    expect(resultado.payload.cnpjDestinatario).toBe(CNPJ_VALIDO);
  });

  it("acumula todos os erros em vez de parar no primeiro", () => {
    const resultado = montarPayloadCotacao({
      ...base,
      cepOrigem: "123",
      documentoDestinatario: "111",
      pesoKg: 0,
      valorMercadoria: 0,
      medidas: { comprimentoCm: 0, larguraCm: 0, alturaCm: 0 },
    });
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.erros).toHaveLength(5);
    expect(resultado.erros.join(" | ")).toContain("CEP de origem");
    expect(resultado.erros.join(" | ")).toContain("Documento do destinatário");
    expect(resultado.erros.join(" | ")).toContain("Cubagem");
  });

  it("recusa CNPJ do remetente com dígito verificador errado", () => {
    const resultado = montarPayloadCotacao({
      ...base,
      cnpjRemetente: "11222333000182",
    });
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.erros).toEqual([
      "CNPJ do remetente inválido: confira o dígito verificador",
    ]);
  });

  it("recusa fator de cubagem ausente, que viria do cadastro da transportadora", () => {
    const resultado = montarPayloadCotacao({ ...base, fatorCubagem: 0 });
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.erros).toContain(
      "Fator de cubagem da transportadora não configurado",
    );
  });
});

describe("pesoTaxavel", () => {
  it("converte a caixa em cm para m³ antes de multiplicar o fator", () => {
    // 0,4 × 0,3 × 0,2 = 0,024 m³; 2 volumes = 0,048 m³ × 300 kg/m³ = 14,4 kg
    expect(pesoCubado(base.medidas, 2, 300)).toBe(14.4);
  });

  it("avisa quando o volume pesa mais que o peso real (etapa 049)", () => {
    const taxavel = pesoTaxavel(base);
    expect(taxavel).toEqual({
      real: 12,
      cubado: 14.4,
      taxavel: 14.4,
      pagaVolume: true,
    });
  });

  it("usa o peso real quando ele já cobre a cubagem", () => {
    const taxavel = pesoTaxavel({ ...base, pesoKg: 30 });
    expect(taxavel.taxavel).toBe(30);
    expect(taxavel.pagaVolume).toBe(false);
  });
});

describe("normalizarRespostaCotacao", () => {
  it("lê valor e prazo da resposta no envelope do gateway", () => {
    const cotacao = normalizarRespostaCotacao(
      {
        ok: true,
        data: {
          totalFrete: "123,45",
          prazo: 3,
          validade: "2026-12-13T23:59:59",
        },
      },
      "R",
    );
    expect(cotacao).toEqual({
      valor: 123.45,
      prazoDias: 3,
      modal: "R",
      validade: "2026-12-13T23:59:59",
    });
  });

  it("aceita as outras grafias de campo que a API já usou", () => {
    const cotacao = normalizarRespostaCotacao(
      { data: { valorFrete: "98.5", prazoEntrega: "5" } },
      "A",
    );
    expect(cotacao.valor).toBe(98.5);
    expect(cotacao.prazoDias).toBe(5);
    expect(cotacao.modal).toBe("A");
  });

  it("lê milhar em reais sem dividir por mil nem perder o valor", () => {
    const valorDe = (totalFrete: unknown) =>
      normalizarRespostaCotacao({ data: { totalFrete } }, "R").valor;
    expect(valorDe("1.500")).toBe(1500);
    expect(valorDe("1.234,56")).toBe(1234.56);
    expect(valorDe(1500.5)).toBe(1500.5);
  });

  it("não inventa valor quando a resposta veio sem cotação", () => {
    const cotacao = normalizarRespostaCotacao(
      { ok: false, data: null, error: {} },
      "R",
    );
    expect(cotacao.valor).toBeNull();
    expect(cotacao.prazoDias).toBeNull();
    expect(cotacao.validade).toBeNull();
  });
});

describe("validadeEmIso", () => {
  it.each([
    // sem fuso vale Brasília; só a data vale até o fim do dia
    ["2026-12-13T23:59:59", "2026-12-14T02:59:59.000Z"],
    ["2026-12-13 18:00", "2026-12-13T21:00:00.000Z"],
    ["2026-12-13", "2026-12-14T02:59:59.000Z"],
    ["13/12/2026", "2026-12-14T02:59:59.000Z"],
    ["13/12/2026 12:30:15", "2026-12-13T15:30:15.000Z"],
    // fuso informado pela API é respeitado
    ["2026-12-13T23:59:59Z", "2026-12-13T23:59:59.000Z"],
    ["2026-12-13T23:59:59.000-0300", "2026-12-14T02:59:59.000Z"],
  ])("%s vence em %s", (validade, esperado) => {
    expect(validadeEmIso(validade)).toBe(esperado);
  });

  it.each([
    null,
    "",
    "24 horas",
    "31/02/2026",
    "2026-13-01",
    "2026-12-13T25:00:00",
    "12-13-2026",
  ])("não grava data inválida: %s", (validade) => {
    expect(validadeEmIso(validade)).toBeNull();
  });
});
