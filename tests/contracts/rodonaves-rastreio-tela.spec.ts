/**
 * Contrato da tela de rastreio (etapa 005 do plano de transportadoras).
 *
 * O painel precisa ler o payload do spec v3 (`events[]`) sem perder o formato
 * antigo, ter a aba de passos detalhados e o estado vazio do 204. O 204 e
 * tratado no `apiGet` do edge: sem isso o `res.json()` estourava no parse.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const painel = readFileSync(
  join(raiz, "src/components/rodonaves/RTETrackingPanel.tsx"),
  "utf8",
);
const hook = readFileSync(
  join(raiz, "src/hooks/logistics/useRodonavesTracking.tsx"),
  "utf8",
);
const edge = readFileSync(
  join(raiz, "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

describe("tela de rastreio unitario", () => {
  it("usa o helper de timeline em vez de ler Tracking direto", () => {
    expect(painel).toContain("eventosDoRastreio");
    expect(painel).toContain("EventoTimeline");
    expect(painel).not.toContain("d?.data?.Tracking");
  });

  it("tem aba propria para os passos detalhados", () => {
    expect(painel).toContain('TabsTrigger value="steps"');
    expect(painel).toContain('TabsContent value="steps"');
    expect(painel).toContain("getTrackingSteps");
  });

  it("mostra estado vazio quando nao ha evento", () => {
    expect(painel).toContain("Nenhum evento para este rastreio");
  });

  it("o hook envia os parametros do rastreio e dos passos", () => {
    expect(hook).toContain('invokeEdge("rodonaves-api", { action, ...params })');
    expect(hook).toContain('invokeRodonaves("track", params)');
    expect(hook).toContain('"tracking-steps"');
  });

  it("o edge nao estoura em resposta 204 e preserva os tres nomes de evento", () => {
    expect(edge).toContain("res.status === 204");
    expect(edge).toContain("(result as Record<string, unknown>).Events");
    expect(edge).toContain("(result as Record<string, unknown>).Tracking");
  });
});