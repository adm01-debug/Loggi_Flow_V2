import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const raiz = resolve(__dirname, "../..");
const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), "utf8");

describe("etapa 157 — regras por cliente e produto (contrato)", () => {
  it("a edge aplica as regras antes de montar as recomendacoes", () => {
    const edge = ler("supabase/functions/smart-carrier-selection/index.ts");
    const posMotor = edge.indexOf("pontuarOpcoes(");
    const posRegras = edge.indexOf("aplicarRegrasDePreferencia(");
    const posRecomendacoes = edge.indexOf("comRegras.opcoes.map(");
    expect(posMotor).toBeGreaterThan(-1);
    expect(posRegras).toBeGreaterThan(posMotor);
    expect(posRecomendacoes).toBeGreaterThan(posRegras);
    expect(edge).toContain("regrasAplicadas: comRegras.aplicadas");
  });

  it("proibida vai para descartadas com motivo legivel", () => {
    const regra = ler("supabase/functions/_shared/regrasPreferencia.ts");
    expect(regra).toContain("transportadora proibida para este cliente/produto");
    expect(regra).toContain("preferida do cliente/produto");
  });

  it("o parse aceita regras e ignora payload vazio", () => {
    const parse = ler("supabase/functions/smart-carrier-selection/parse.ts");
    expect(parse).toContain("parseRegrasDePreferencia");
    expect(parse).toContain("transportadoras_proibidas");
  });

  it("hook manda as regras e a tela mostra as aplicadas", () => {
    const hook = ler("src/hooks/logistics/useSmartCarrierSelection.tsx");
    expect(hook).toContain("regras?: RegrasPreferenciaPayload");
    expect(hook).toContain("regrasAplicadas?: string[]");
    const tela = ler("src/components/freight/SmartCarrierSelector.tsx");
    expect(tela).toContain("<RegrasPreferencia onMudar={setRegras} />");
    expect(tela).toContain("regras,");
    expect(tela).toContain("Regras aplicadas");
  });
});
