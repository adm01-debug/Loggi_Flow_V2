import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// `feature_flags.ai-assistant-v2` nao era lida em nenhum lado. Cada pergunta ao
// assistente e uma chamada paga de IA (gemini) precedida de 8 consultas de
// contexto, e o interruptor nao tinha efeito nenhum.
const FUNCAO = join(
  process.cwd(),
  "supabase/functions/ai-logistics-assistant/index.ts",
);
const src = readFileSync(FUNCAO, "utf8");

describe("ai-logistics-assistant: flag ai-assistant-v2", () => {
  it("lê a flag no banco", () => {
    expect(src).toContain(
      'import { isFlagDisabled } from "../_shared/featureFlags.ts";',
    );
    expect(src).toContain('.eq("key", "ai-assistant-v2")');
    expect(src).toContain('isFlagDisabled(flagLinhas, "ai-assistant-v2")');
  });

  it("a guarda vem antes da chave de IA, do contexto e da chamada paga", () => {
    const guarda = src.indexOf('isFlagDisabled(flagLinhas, "ai-assistant-v2")');
    expect(guarda).toBeGreaterThan(0);
    for (const depois of [
      'Deno.env.get("GOOGLE_API_KEY")',
      "resTransportadoras",
      "safeFetch(",
    ]) {
      expect(src.indexOf(depois)).toBeGreaterThan(guarda);
    }
  });

  it("desligada, responde no formato que o front interpreta e sem erro", () => {
    const bloco = src.slice(
      src.indexOf('isFlagDisabled(flagLinhas, "ai-assistant-v2")'),
      src.indexOf('Deno.env.get("GOOGLE_API_KEY")'),
    );
    expect(bloco).toContain("Assistente de IA desativado nas configurações.");
    expect(bloco).toContain("choices: [{ delta: { content: aviso } }]");
    expect(bloco).toContain("data: [DONE]");
    expect(bloco).toContain("disabled: true");
    expect(bloco).not.toContain("success: false");
  });
});
