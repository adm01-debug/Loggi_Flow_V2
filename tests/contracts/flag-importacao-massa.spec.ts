import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AVISO_IMPORTACAO_CARREGANDO,
  AVISO_IMPORTACAO_DESATIVADA,
  estadoImportacaoMassa,
} from "../../src/lib/importacaoMassa";

const TELA = join(process.cwd(), "src/pages/ImportacaoMassa.tsx");

describe("flag bulk_import_enabled: estado da tela", () => {
  it("bloqueia e avisa quando a flag esta desligada", () => {
    const estado = estadoImportacaoMassa(
      [{ key: "bulk_import_enabled", is_enabled: false }],
      false,
    );
    expect(estado.bloqueada).toBe(true);
    expect(estado.banner).toBe(AVISO_IMPORTACAO_DESATIVADA);
    expect(estado.motivo).toBe(AVISO_IMPORTACAO_DESATIVADA);
  });

  it("libera quando a flag esta ligada", () => {
    const estado = estadoImportacaoMassa(
      [{ key: "bulk_import_enabled", is_enabled: true }],
      false,
    );
    expect(estado).toEqual({ bloqueada: false, banner: "", motivo: "" });
  });

  it("flag ausente nao desliga a importacao", () => {
    expect(estadoImportacaoMassa([], false).bloqueada).toBe(false);
    expect(estadoImportacaoMassa(undefined, false).bloqueada).toBe(false);
  });

  it("bloqueia sem banner enquanto as configuracoes carregam", () => {
    const estado = estadoImportacaoMassa(undefined, true);
    expect(estado.bloqueada).toBe(true);
    expect(estado.banner).toBe("");
    expect(estado.motivo).toBe(AVISO_IMPORTACAO_CARREGANDO);
  });
});

describe("flag bulk_import_enabled: ligacao com a tela", () => {
  const tela = readFileSync(TELA, "utf8");

  it("a tela calcula o estado pela flag", () => {
    expect(tela).toContain("estadoImportacaoMassa(");
    expect(tela).toContain("useFeatureFlags()");
  });

  it("o handler de importacao sai antes de gravar quando bloqueado", () => {
    expect(tela).toMatch(
      /if \(importacao\.bloqueada\) \{\s*toast\.error\(importacao\.motivo\);\s*return;\s*\}/,
    );
  });

  it("o aviso aparece na tela", () => {
    expect(tela).toContain("{importacao.banner}");
  });
});
