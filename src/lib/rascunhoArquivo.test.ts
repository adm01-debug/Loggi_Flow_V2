import { describe, expect, it } from "vitest";
import {
  chaveDoArquivo,
  gravarArquivoRascunho,
  lerArquivoRascunho,
  limparArquivoRascunho,
} from "@/lib/rascunhoArquivo";

describe("rascunho de arquivo", () => {
  it("separa a chave por fluxo e por usuario", () => {
    expect(chaveDoArquivo("importacao-entregas", "u-1")).toBe(
      "importacao-entregas:u-1",
    );
    expect(chaveDoArquivo("importacao-entregas", null)).toBe(
      "importacao-entregas:-",
    );
  });

  it("sem IndexedDB nao lanca e devolve vazio", async () => {
    const arquivo = new File(["a,b"], "entregas.csv", { type: "text/csv" });
    await expect(
      gravarArquivoRascunho("importacao-entregas", "u-1", arquivo),
    ).resolves.toBe(false);
    await expect(
      lerArquivoRascunho("importacao-entregas", "u-1"),
    ).resolves.toBeNull();
    await expect(limparArquivoRascunho("importacao-entregas", "u-1")).resolves.toBeUndefined();
  });
});
