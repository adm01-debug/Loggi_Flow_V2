import { describe, expect, it } from "vitest";
import { podeVoltarParaEtapa } from "./importacaoMassa";

describe("podeVoltarParaEtapa (etapa 086)", () => {
  it("volta da selecao de tipo para a etapa anterior de configuracao", () => {
    expect(podeVoltarParaEtapa(0, 1, false)).toBe(true);
  });

  it("processamento e resultado nao sao etapa de volta", () => {
    expect(podeVoltarParaEtapa(2, 2, false)).toBe(false);
    expect(podeVoltarParaEtapa(2, 3, false)).toBe(false);
    // Depois de finalizar, voltar a configuracao libera importar outro tipo.
    expect(podeVoltarParaEtapa(0, 3, false)).toBe(true);
  });

  it("nao navega enquanto a importacao esta rodando", () => {
    expect(podeVoltarParaEtapa(0, 1, true)).toBe(false);
  });

  it("nao avanca nem repete a etapa atual", () => {
    expect(podeVoltarParaEtapa(1, 1, false)).toBe(false);
    expect(podeVoltarParaEtapa(0, 0, false)).toBe(false);
  });
});
