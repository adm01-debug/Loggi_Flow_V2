import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isFlagEnabled } from "../../src/lib/featureFlagValue";

const TELA = join(process.cwd(), "src/pages/CotacaoMultiCanal.tsx");

describe("flag carrier-negotiation-ai: estado", () => {
  it("desligada no banco nao libera a negociacao", () => {
    expect(
      isFlagEnabled(
        [{ key: "carrier-negotiation-ai", is_enabled: false }],
        "carrier-negotiation-ai",
      ),
    ).toBe(false);
  });

  it("ligada no banco libera a negociacao", () => {
    expect(
      isFlagEnabled(
        [{ key: "carrier-negotiation-ai", is_enabled: true }],
        "carrier-negotiation-ai",
      ),
    ).toBe(true);
  });

  it("flag ausente nao libera a negociacao (recurso novo comeca desligado)", () => {
    expect(isFlagEnabled([], "carrier-negotiation-ai")).toBe(false);
    expect(isFlagEnabled(undefined, "carrier-negotiation-ai")).toBe(false);
  });
});

describe("flag carrier-negotiation-ai: ligacao com a tela", () => {
  const tela = readFileSync(TELA, "utf8");

  it("a tela le a flag pelo useFeatureFlags", () => {
    expect(tela).toContain(
      'isFlagEnabled(\n    flags as FeatureFlagRow[],\n    "carrier-negotiation-ai",\n  )',
    );
  });

  it("o NegotiationAssistant so renderiza com a flag ligada", () => {
    expect(tela).toContain("{melhorCotacao && negociacaoIaAtiva && (");
  });
});
