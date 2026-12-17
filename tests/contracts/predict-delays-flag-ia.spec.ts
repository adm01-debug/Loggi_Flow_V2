import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// `feature_flags.ai_predictions_enabled` nao era lida em nenhum lado. O front
// passou a respeitar a flag, mas o cron `predict-delays-scheduled` chama
// `predict-delays` direto a cada 30 min: sem a guarda dentro da funcao,
// desligar a previsao no painel nao parava o custo de IA.
const FUNCAO = join(
  process.cwd(),
  "supabase/functions/predict-delays/index.ts",
);
const src = readFileSync(FUNCAO, "utf8");

describe("predict-delays: flag ai_predictions_enabled", () => {
  it("lê a flag no banco antes de gerar previsão", () => {
    expect(src).toContain(
      'import { isFlagDisabled } from "../_shared/featureFlags.ts";',
    );
    expect(src).toContain('.eq("key", "ai_predictions_enabled")');
  });

  it("a guarda vem antes do cache e da geração", () => {
    const guarda = src.indexOf(
      'isFlagDisabled(flagLinhas, "ai_predictions_enabled")',
    );
    const cache = src.indexOf("1. Check for recent cached predictions");
    expect(guarda).toBeGreaterThan(-1);
    expect(cache).toBeGreaterThan(guarda);
  });

  it("desligada, responde vazio e explícito, sem virar erro para quem chamou", () => {
    expect(src).toContain("disabled: true,");
    const trecho = src.slice(
      src.indexOf('isFlagDisabled(flagLinhas, "ai_predictions_enabled")'),
      src.indexOf("1. Check for recent cached predictions"),
    );
    expect(trecho).toContain("predictions: [],");
    expect(trecho).not.toContain("error:");
  });
});
