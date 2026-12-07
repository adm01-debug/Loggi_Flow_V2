import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { densityCssVars, densityTokens } from "./densityTokens";

const ler = (arquivo: string) =>
  readFileSync(resolve(process.cwd(), arquivo), "utf8");

const layouts = {
  menu: "src/components/layout/AppSidebar.tsx",
  cabecalho: "src/components/layout/Header.tsx",
  barraInferior: "src/components/layout/MobileBottomNav.tsx",
};

describe("densidade no shell (etapa 190)", () => {
  it("padrão preserva exatamente o espaçamento anterior do shell", () => {
    expect(densityTokens("standard")).toMatchObject({
      navItemPadding: "0.5rem",
      shellPaddingX: "1rem",
    });
    expect(densityTokens(undefined).navItemPadding).toBe("0.5rem");
  });

  it("cada densidade produz um espaçamento distinto para o shell", () => {
    const valores = (["compact", "standard", "comfortable"] as const).map(
      (d) => {
        const { navItemPadding, shellPaddingX } = densityTokens(d);
        return `${navItemPadding}|${shellPaddingX}`;
      },
    );
    expect(new Set(valores).size).toBe(3);
  });

  it("escreve as variáveis do shell junto das variáveis de tabela", () => {
    const vars = densityCssVars("compact");
    expect(vars["--density-nav-item-padding"]).toBe("0.25rem");
    expect(vars["--density-shell-padding-x"]).toBe("0.75rem");
    expect(vars["--ui-padding"]).toBe("0.5rem");
  });

  it("menu lateral consome as variáveis de densidade", () => {
    const menu = ler(layouts.menu);
    expect(menu).toContain("--density-shell-padding-x");
    expect(menu).toContain("--density-nav-item-padding");
    expect(menu).not.toContain("px-4 py-3 rounded-xl");
    expect(menu).not.toContain("px-3 py-2 rounded-lg");
  });

  it("cabeçalho consume a variável de padding horizontal", () => {
    const cabecalho = ler(layouts.cabecalho);
    expect(cabecalho).toContain("--density-shell-padding-x");
    expect(cabecalho).not.toContain("px-4 sm:px-10");
  });

  it("barra inferior do celular consome a variável de espaçamento vertical", () => {
    const barra = ler(layouts.barraInferior);
    expect(barra).toContain("--density-nav-item-padding");
    expect(barra).not.toContain("py-2 px-1");
  });
});
