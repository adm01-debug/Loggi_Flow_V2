import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Etapa 077 do plano de UX: todo modal precisa de titulo (visivel ou `sr-only`),
// senao o Radix avisa e o leitor de tela anuncia um dialogo sem nome.
const RAIZ = join(process.cwd(), "src");

function arquivosFonte(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      if (nome === "ui") return [];
      return arquivosFonte(caminho);
    }
    return /\.(tsx?|jsx?)$/.test(nome) ? [caminho] : [];
  });
}

const fontes = arquivosFonte(RAIZ).map((caminho) => ({
  rel: caminho.slice(process.cwd().length + 1).replace(/\\/g, "/"),
  texto: readFileSync(caminho, "utf8"),
}));

describe("modais com nome acessivel (etapa 077)", () => {
  it("todo SheetContent tem SheetTitle", () => {
    const semTitulo = fontes
      .filter(
        (f) =>
          f.texto.includes("<SheetContent") && !f.texto.includes("SheetTitle"),
      )
      .map((f) => f.rel);
    expect(semTitulo).toEqual([]);
  });

  it("todo DialogContent tem DialogTitle", () => {
    const semTitulo = fontes
      .filter(
        (f) =>
          f.texto.includes("<DialogContent") &&
          !f.texto.includes("DialogTitle"),
      )
      .map((f) => f.rel);
    expect(semTitulo).toEqual([]);
  });

  it("o painel Mais da barra inferior anuncia o proprio titulo", () => {
    const nav = fontes.find(
      (f) => f.rel === "src/components/layout/MobileBottomNav.tsx",
    );
    expect(nav?.texto).toContain(
      '<SheetTitle className="sr-only">Mais módulos</SheetTitle>',
    );
  });
});
