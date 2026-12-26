import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

/** Luminancia relativa de uma cor em HSL (h 0-360, s/l 0-1), padrao WCAG 2.1. */
function luminancia(h: number, s: number, l: number): number {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const canal = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * canal(f(0)) + 0.7152 * canal(f(8)) + 0.0722 * canal(f(4));
}

function contraste(a: number, b: number): number {
  const [claro, escuro] = a > b ? [a, b] : [b, a];
  return (claro + 0.05) / (escuro + 0.05);
}

function tokenDaCss(nome: string): [number, number, number] {
  const m = new RegExp(`${nome}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`).exec(
    ler("src/index.css"),
  );
  expect(m, `token ausente: ${nome}`).not.toBeNull();
  return [Number(m?.[1]), Number(m?.[2]) / 100, Number(m?.[3]) / 100];
}

describe("contraste dos elementos de navegacao (etapa 129)", () => {
  it("o cinza da navegacao passa em texto normal sobre o fundo do app", () => {
    const [h, s, l] = tokenDaCss("--nav-foreground");
    const [hf, sf, lf] = tokenDaCss("--background");
    expect(contraste(luminancia(h, s, l), luminancia(hf, sf, lf))).toBeGreaterThanOrEqual(4.5);
  });

  it("o token existe no Tailwind como text-nav-foreground", () => {
    expect(ler("tailwind.config.ts")).toContain("foreground: \"hsl(var(--nav-foreground))\"");
  });

  it("bottom nav, trilha e Voltar usam o tom legivel", () => {
    expect(ler("src/components/layout/MobileBottomNav.tsx")).toContain("text-nav-foreground");
    expect(ler("src/components/common/Breadcrumbs.tsx")).toContain("text-nav-foreground");
    expect(ler("src/components/common/PageBackButton.tsx")).toContain("text-nav-foreground");
  });

  it("o rotulo do bottom nav subiu de 10 para 11 px ou mais", () => {
    const nav = ler("src/components/layout/MobileBottomNav.tsx");
    // A etapa 157 trocou o 11 px por `text-xs` (12 px): a assercao antiga
    // (`toContain("text-[11px]")`) reprovava a propria melhoria de acessibilidade.
    expect(nav).toContain("text-xs");
    // Nenhum rotulo desce de 12 px.
    expect(nav.match(/text-\[(?:[6-9]|1[01])px\]/g) ?? []).toEqual([]);
  });
});
