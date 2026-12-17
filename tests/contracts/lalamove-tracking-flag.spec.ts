import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// `feature_flags.realtime-tracking-lalamove` nao era lida em nenhum lado. A tela
// consulta a cada 10 s, mas qualquer cliente com JWT chama esta funcao direto:
// sem a guarda no edge o interruptor nao fecharia a torneira.
const FUNCAO = join(
  process.cwd(),
  "supabase/functions/lalamove-tracking/index.ts",
);
const src = readFileSync(FUNCAO, "utf8");

describe("lalamove-tracking: flag realtime-tracking-lalamove", () => {
  it("lê a flag no banco", () => {
    expect(src).toContain(
      'import { isFlagDisabled } from "../_shared/featureFlags.ts";',
    );
    expect(src).toContain('.eq("key", "realtime-tracking-lalamove")');
  });

  it("a guarda vem antes do switch que chama a Lalamove", () => {
    const guarda = src.indexOf(
      'isFlagDisabled(flagLinhas, "realtime-tracking-lalamove")',
    );
    const despacho = src.indexOf("switch (action) {");
    const pedido = src.indexOf('lalamoveRequest(\n            "GET"');
    expect(guarda).toBeGreaterThan(-1);
    expect(despacho).toBeGreaterThan(guarda);
    expect(pedido).toBeGreaterThan(guarda);
  });

  it("o ping de diagnóstico fica fora da guarda", () => {
    expect(src).toContain('if (action !== "test") {');
  });

  it("desligada, responde o motivo sem erro e não chama a Lalamove", () => {
    const inicio = src.indexOf(
      "Rastreio Lalamove ignorado — realtime-tracking-lalamove esta desligada",
    );
    const trecho = src.slice(inicio, src.indexOf("switch (action) {"));
    expect(trecho).toContain(
      'skipped: "realtime_tracking_lalamove_desativado"',
    );
    expect(trecho).toContain("desativado nas configurações");
    expect(trecho).not.toContain("lalamoveRequest(");
    expect(trecho).not.toContain("error:");
  });
});
