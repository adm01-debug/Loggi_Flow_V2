import { describe, expect, it } from "vitest";
import {
  apenasDigitos,
  documentoFormatado,
  freteNaoVinculado,
  linhasDeFretesAvulsos,
  nfNormalizada,
  sugerirVinculo,
} from "../../../supabase/functions/_shared/rodonaves-fretes-avulsos";
import type { FreteDoLote } from "../../../supabase/functions/_shared/rodonaves-batch";

const frete = (extra: Partial<FreteDoLote> = {}): FreteDoLote => ({
  chave: "CTE123",
  cte: "CTE123",
  protocolo: null,
  nf: null,
  eventos: 1,
  ...extra,
});

const vazio = {
  protocolos: new Set<string>(),
  ctes: new Set<string>(),
  nfs: new Set<string>(),
};

describe("normalização de NF e documento", () => {
  it("compara NF sem pontuação e sem zeros à esquerda", () => {
    expect(nfNormalizada("000123")).toBe("123");
    expect(nfNormalizada("NF 123/1")).toBe("1231");
    expect(nfNormalizada(null)).toBe("");
  });

  it("formata CNPJ e CPF como o cadastro guarda", () => {
    expect(documentoFormatado("12345678000190")).toBe("12.345.678/0001-90");
    expect(documentoFormatado("12345678901")).toBe("123.456.789-01");
    expect(documentoFormatado("123")).toBeNull();
    expect(apenasDigitos("12.345.678/0001-90")).toBe("12345678000190");
  });
});

describe("freteNaoVinculado", () => {
  it("reconhece frete já vinculado por CT-e, protocolo ou NF", () => {
    expect(
      freteNaoVinculado(frete(), { ...vazio, ctes: new Set(["CTE123"]) }),
    ).toBe(false);
    expect(
      freteNaoVinculado(frete({ chave: "P1", cte: null, protocolo: "P1" }), {
        ...vazio,
        protocolos: new Set(["P1"]),
      }),
    ).toBe(false);
    expect(
      freteNaoVinculado(frete({ chave: "NF1", cte: null, nf: "000123" }), {
        ...vazio,
        nfs: new Set(["123"]),
      }),
    ).toBe(false);
  });

  it("frete desconhecido vira pendência", () => {
    expect(freteNaoVinculado(frete(), vazio)).toBe(true);
  });
});

describe("sugerirVinculo", () => {
  const candidatas = [
    { id: "e1", nfRemessa: "123", documento: "12345678000190" },
    { id: "e2", nfRemessa: "999", documento: "98765432000111" },
  ];

  it("prefere a NF idêntica", () => {
    expect(sugerirVinculo(frete({ nf: "123" }), candidatas)).toEqual({
      entregaId: "e1",
      motivo: "NF 123",
    });
  });

  it("casa NF com zeros à esquerda", () => {
    expect(sugerirVinculo(frete({ nf: "000123" }), candidatas)).toEqual({
      entregaId: "e1",
      motivo: "NF 000123 (zeros à esquerda)",
    });
  });

  it("cai para o destinatário quando a NF não casa", () => {
    expect(
      sugerirVinculo(
        frete({ nf: "555", destinatarioDocumento: "98.765.432/0001-11" }),
        candidatas,
      ),
    ).toEqual({ entregaId: "e2", motivo: "destinatário 98765432000111" });
  });

  it("sem candidata não sugere nada", () => {
    expect(sugerirVinculo(frete({ nf: "555" }), [])).toBeNull();
  });
});

describe("linhasDeFretesAvulsos", () => {
  it("monta a pendência com dados do frete e a sugestão", () => {
    const [linha] = linhasDeFretesAvulsos(
      "transp-1",
      [
        frete({
          nf: "123",
          destinatarioDocumento: "12345678000190",
          destinatarioNome: "Cliente X",
          cidade: "São Paulo",
          uf: "SP",
          ocorridoEm: "2026-12-11T12:10:00.000Z",
        }),
      ],
      [{ id: "e1", nfRemessa: "123", documento: "12345678000190" }],
    );
    expect(linha.transportadora_id).toBe("transp-1");
    expect(linha.numero_cte).toBe("CTE123");
    expect(linha.sugestao_entrega_id).toBe("e1");
    expect(linha.sugestao_motivo).toBe("NF 123");
    expect(linha.cidade).toBe("São Paulo");
    expect(linha.ocorrido_em).toBe("2026-12-11T12:10:00.000Z");
  });
});
