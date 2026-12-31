import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A aba "Política da Corrida" (E364) ficou na tela sem botão: o conteúdo voltou
// num resgate e o gatilho não, então ninguém chegava ao teto da corrida.
const fonte = readFileSync("src/pages/ConfiguracoesFrete.tsx", "utf8");
const valores = (marca: string) =>
  [...fonte.matchAll(new RegExp(`<${marca}\\s+value="([^"]+)"`, "g"))]
    .map((m) => m[1])
    .sort((a, b) => a.localeCompare(b));

describe("ConfiguracoesFrete: abas", () => {
  it("todo conteúdo de aba tem botão que leva até ele", () => {
    expect(valores("TabsContent")).toContain("politica-corrida");
    expect(valores("TabsTrigger")).toEqual(valores("TabsContent"));
  });
});
