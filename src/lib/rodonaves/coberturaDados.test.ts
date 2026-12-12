import { describe, expect, it } from "vitest";

import {
  METAS_COBERTURA,
  agregaCobertura,
  abaixoDaMeta,
  percentual,
  type EnvioParaCobertura,
} from "./coberturaDados";

const envio = (parcial: Partial<EnvioParaCobertura> = {}): EnvioParaCobertura => ({
  transportadora: "Rodonaves",
  protocolo: null,
  chaveNfe: null,
  comprovanteUrl: null,
  valorFrete: null,
  ...parcial,
});

describe("cobertura de dados (etapa 195)", () => {
  it("base vazia nao inventa 0 por cento", () => {
    const resumo = agregaCobertura([]);
    expect(resumo.total).toBe(0);
    expect(resumo.percentuais.protocolo).toBeNull();
    expect(resumo.linhas).toEqual([]);
  });

  it("conta cada indicador pelo que existe no envio", () => {
    const resumo = agregaCobertura([
      envio({ protocolo: "P1", chaveNfe: "3520", comprovanteUrl: "https://x/1.jpg", valorFrete: 120 }),
      envio({ protocolo: "P2" }),
      envio({ protocolo: "" }),
      envio({ valorFrete: 0 }),
    ]);
    expect(resumo.percentuais.protocolo).toBe(50);
    expect(resumo.percentuais.chaveNfe).toBe(25);
    expect(resumo.percentuais.comprovante).toBe(25);
    expect(resumo.percentuais.frete).toBe(25);
  });

  it("frete zerado nao conta como cobrado", () => {
    const resumo = agregaCobertura([envio({ valorFrete: 0 }), envio({ valorFrete: 89.9 })]);
    expect(resumo.percentuais.frete).toBe(50);
  });

  it("separa por transportadora e ordena pela base maior", () => {
    const resumo = agregaCobertura([
      envio({ transportadora: "Braspress", protocolo: "B1" }),
      envio({ transportadora: "Rodonaves", protocolo: "R1" }),
      envio({ transportadora: "Rodonaves", protocolo: "R2" }),
    ]);
    expect(resumo.linhas.map((l) => l.transportadora)).toEqual(["Rodonaves", "Braspress"]);
    expect(resumo.linhas[0].percentuais.protocolo).toBe(100);
    expect(resumo.linhas[1].total).toBe(1);
  });

  it("aponta abaixo da meta so quando ha base", () => {
    expect(abaixoDaMeta(null, "protocolo")).toBe(false);
    expect(abaixoDaMeta(METAS_COBERTURA.protocolo - 1, "protocolo")).toBe(true);
    expect(abaixoDaMeta(METAS_COBERTURA.protocolo, "protocolo")).toBe(false);
    expect(percentual(1, 3)).toBe(33);
  });
});
