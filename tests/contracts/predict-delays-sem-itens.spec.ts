import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Medido em producao em 2026-12-06: `entregas` em despachado/em_transito/
// saiu_entrega e `coletas` em solicitada/em_transito estavam zeradas, e
// `ai_delay_predictions`/`delay_predictions_history` tinham 0 linhas. Mesmo
// assim o cron de 30 min montava prompt com arrays vazios e pagava a chamada
// de IA, que voltava 500 depois de ~11 s.
const FUNCAO = join(
  process.cwd(),
  "supabase/functions/predict-delays/index.ts",
);
const src = readFileSync(FUNCAO, "utf8");

const GUARDA = 'skipped: "sem_itens_em_aberto"';

describe("predict-delays: nada em trânsito", () => {
  it("sai antes do clima e da IA quando não há entrega nem coleta em aberto", () => {
    const guarda = src.indexOf(GUARDA);
    const clima = src.indexOf("getWeatherForRoutes(coords)");
    const ia = src.indexOf('withCircuitBreaker("ai-gateway"');
    expect(guarda).toBeGreaterThan(-1);
    expect(clima).toBeGreaterThan(guarda);
    expect(ia).toBeGreaterThan(guarda);
  });

  it("a condição olha as duas listas, não só entregas", () => {
    expect(src).toContain("entregasForAnalysis.length === 0 &&");
    expect(src).toContain("coletasForAnalysis.length === 0");
  });

  it("a resposta é vazia e explícita, sem virar erro para quem chamou", () => {
    const inicio = src.indexOf("Delay prediction skipped — nothing in transit");
    const trecho = src.slice(inicio, src.indexOf("const occurrenceStats"));
    expect(trecho).toContain("predictions: [],");
    expect(trecho).toContain("total_analisados: 0,");
    expect(trecho).not.toContain("error:");
  });
});
