import { beforeEach, describe, expect, it } from "vitest";
import {
  VALIDADE_RASCUNHO_MS,
  chaveDoRascunho,
  gravarRascunho,
  lerRascunho,
  limparRascunho,
  limparTodosOsRascunhos,
} from "./rascunhoFluxo";

interface Dados {
  origem: string;
  peso: string;
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("rascunhoFluxo (etapas 090-093)", () => {
  it("guarda e le o rascunho do usuario", () => {
    gravarRascunho<Dados>("cotacao", "u-1", { origem: "SP", peso: "2" });
    const lido = lerRascunho<Dados>("cotacao", "u-1");
    expect(lido?.dados).toEqual({ origem: "SP", peso: "2" });
    expect(typeof lido?.salvoEm).toBe("number");
  });

  it("rascunho de um usuario nao aparece para outro", () => {
    gravarRascunho<Dados>("cotacao", "u-1", { origem: "SP", peso: "2" });
    expect(lerRascunho<Dados>("cotacao", "u-2")).toBeNull();
  });

  it("rascunho vencido e descartado e apagado", () => {
    const antigo = Date.now() - VALIDADE_RASCUNHO_MS - 1000;
    gravarRascunho<Dados>("cotacao", "u-1", { origem: "SP", peso: "2" }, antigo);
    expect(lerRascunho<Dados>("cotacao", "u-1")).toBeNull();
    expect(window.localStorage.getItem(chaveDoRascunho("cotacao", "u-1"))).toBeNull();
  });

  it("conteudo corrompido nao derruba a tela", () => {
    window.localStorage.setItem(chaveDoRascunho("cotacao", "u-1"), "{nao-json");
    expect(lerRascunho<Dados>("cotacao", "u-1")).toBeNull();
  });

  it("apaga so o fluxo pedido", () => {
    gravarRascunho<Dados>("cotacao", "u-1", { origem: "SP", peso: "2" });
    gravarRascunho<Dados>("coleta", "u-1", { origem: "RJ", peso: "1" });
    limparRascunho("cotacao", "u-1");
    expect(lerRascunho<Dados>("cotacao", "u-1")).toBeNull();
    expect(lerRascunho<Dados>("coleta", "u-1")).not.toBeNull();
  });

  it("saida da conta limpa os rascunhos de todos os fluxos", () => {
    gravarRascunho<Dados>("cotacao", "u-1", { origem: "SP", peso: "2" });
    gravarRascunho<Dados>("coleta", "u-2", { origem: "RJ", peso: "1" });
    limparTodosOsRascunhos();
    expect(lerRascunho<Dados>("cotacao", "u-1")).toBeNull();
    expect(lerRascunho<Dados>("coleta", "u-2")).toBeNull();
  });
});
