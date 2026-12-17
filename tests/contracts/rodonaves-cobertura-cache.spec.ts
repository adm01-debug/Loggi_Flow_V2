import { describe, expect, it } from "vitest";
import {
  chaveDeSimulacao,
  coberturaBloqueiaCotacao,
  mensagemForaDeCobertura,
} from "../../supabase/functions/_shared/rodonaves-quotation";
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
describe("etapa 038: chave de cache da simulacao", () => {
  const base = {
    cepOrigem: "07000-000",
    cepDestino: "66000-000",
    originCityId: 207,
    destinationCityId: 812,
    peso: 10,
    volumes: 1,
    valorMercadoria: 500,
    documentoDestinatario: "123.456.789-00",
  };

  it("normaliza CEP e documento", () => {
    const chave = chaveDeSimulacao(base);
    expect(chave).toBe(chaveDeSimulacao({ ...base, cepOrigem: "07000000", documentoDestinatario: "12345678900" }));
  });

  it("troca a chave quando a embalagem muda de dimensao", () => {
    const a = chaveDeSimulacao({ ...base, packs: [{ Weight: 10, Length: 30, Height: 20, Width: 10 }] });
    const b = chaveDeSimulacao({ ...base, packs: [{ Weight: 10, Length: 40, Height: 20, Width: 10 }] });
    expect(a).not.toBe(b);
  });

  it("ordem dos packs nao muda a chave", () => {
    const p1 = { Weight: 5, Length: 20, Height: 10, Width: 10 };
    const p2 = { Weight: 8, Length: 30, Height: 20, Width: 20 };
    expect(chaveDeSimulacao({ ...base, packs: [p1, p2] })).toBe(
      chaveDeSimulacao({ ...base, packs: [p2, p1] }),
    );
  });

  it("NCM entra na chave", () => {
    expect(chaveDeSimulacao({ ...base, ncm: "95030000" })).not.toBe(
      chaveDeSimulacao({ ...base, ncm: "48191000" }),
    );
  });

  it("sem packs e sem NCM usa marcadores estaveis", () => {
    const chave = chaveDeSimulacao(base);
    expect(chave).toContain("sem_packs");
    expect(chave).toContain("sem_ncm");
    expect(chave.startsWith("rodonaves_quote_")).toBe(true);
  });
});
