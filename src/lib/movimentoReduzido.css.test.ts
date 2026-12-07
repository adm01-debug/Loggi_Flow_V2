import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf-8");

// Etapa 119: o CSS precisa reagir as duas formas de pedir menos movimento —
// a preferencia do sistema e o interruptor dos ajustes (data-reduce-motion).
describe("menos movimento no CSS (etapa 119)", () => {
  it("respeita a preferencia do sistema", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it("reage ao interruptor do app, ligado e desligado", () => {
    expect(css).toContain('html[data-reduce-motion="true"]');
    expect(css).toContain('[data-reduce-motion="false"]');
  });

  it("desliga as animacoes continuas (brilho/pulso)", () => {
    expect(css).toMatch(/html\[data-reduce-motion="true"\][\s\S]*animation: none !important;/);
  });
});
