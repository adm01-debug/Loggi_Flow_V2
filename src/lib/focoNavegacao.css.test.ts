import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");

describe("foco visivel na navegacao (etapa 127)", () => {
  const bloco = css.slice(css.indexOf("ETAPA 127"));

  it("desenha um contorno fora do elemento, nao so um anel interno", () => {
    expect(bloco).toContain(":focus-visible");
    expect(bloco).toMatch(/outline:\s*2px solid/);
    expect(bloco).toContain("outline-offset: 2px");
  });

  it("cobre menu, botoes Voltar, trilha e bottom nav", () => {
    expect(bloco).toContain("a[href]");
    expect(bloco).toContain("button");
    expect(bloco).toContain('[role="tab"]');
  });

  it("inverte o contorno sobre fundo claro para nao sumir", () => {
    // O Prettier formata o seletor em varias linhas ("main\n  :is(").
    expect(bloco).toMatch(/main\s*:is\(/);
    expect(bloco).toContain("outline-color");
  });
});
