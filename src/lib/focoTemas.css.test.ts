import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
const nav = readFileSync(
  resolve(process.cwd(), "src/components/layout/MobileBottomNav.tsx"),
  "utf8",
);

describe("foco visivel nos dois temas (etapa 141)", () => {
  const bloco = css.slice(css.indexOf("ETAPA 141"));

  it("inverte o contorno tambem fora do conteudo, no tema claro", () => {
    // O Prettier formata o seletor em varias linhas (".light\n  :is(").
    expect(bloco).toMatch(/\.light\s*:is\(/);
    expect(bloco).toMatch(/\.high-contrast\.light\s*:is\(/);
    expect(bloco).toMatch(/outline-color:\s*hsl\(var\(--foreground\)/);
  });

  it("cobre menu, trilha, barra inferior e botoes de acao", () => {
    expect(bloco).toContain("a[href]");
    expect(bloco).toContain("button");
    expect(bloco).toContain('[role="menuitem"]');
  });

  it("a barra inferior nao anula o contorno global com outline-none", () => {
    expect(nav).not.toContain("focus:outline-none");
  });
});
