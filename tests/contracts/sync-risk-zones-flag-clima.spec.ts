import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// `feature_flags.weather_risk_enabled` nao era lida em nenhum lado.
// `sync-risk-zones` e o unico produtor que gasta OpenWeather (ate MAX_PONTOS
// chamadas por execucao do cron `risk-zones-sync`), e o interruptor nao tinha
// efeito nenhum.
const FUNCAO = join(
  process.cwd(),
  "supabase/functions/sync-risk-zones/index.ts",
);
const src = readFileSync(FUNCAO, "utf8");

describe("sync-risk-zones: flag weather_risk_enabled", () => {
  it("lê a flag no banco", () => {
    expect(src).toContain(
      'import { isFlagDisabled } from "../_shared/featureFlags.ts";',
    );
    expect(src).toContain('.eq("key", "weather_risk_enabled")');
  });

  it("a guarda vem antes de buscar pontos e de chamar o clima", () => {
    const guarda = src.indexOf(
      'isFlagDisabled(flagLinhas, "weather_risk_enabled")',
    );
    const pontos = src.indexOf('.select("id, latitude, longitude")');
    const clima = src.indexOf("await getWeather(lat, lon)");
    expect(guarda).toBeGreaterThan(-1);
    expect(pontos).toBeGreaterThan(guarda);
    expect(clima).toBeGreaterThan(guarda);
  });

  it("desligada, responde sucesso explícito e não grava zona", () => {
    const inicio = src.indexOf(
      "Risk zone sync skipped — weather_risk_enabled is off",
    );
    const trecho = src.slice(inicio, src.indexOf("const { data: entregas"));
    expect(trecho).toContain('skipped: "weather_risk_desativado"');
    expect(trecho).toContain("zonas: 0,");
    expect(trecho).not.toContain(".insert(");
  });
});
