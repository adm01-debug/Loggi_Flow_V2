import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf-8");
const hook = readFileSync(
  resolve(process.cwd(), "src/features/preferences/hooks/useUserPreferences.ts"),
  "utf-8",
);

// Etapa 187: a preferencia de tamanho de fonte precisa chegar ao shell. O hook
// grava `--font-scale` desde sempre; o que faltava era alguem ler a variavel.
describe("tamanho de fonte do shell (etapa 187)", () => {
  it("o tamanho base do documento segue a escala", () => {
    expect(css).toMatch(/html \{[\s\S]*font-size: calc\(100% \* var\(--font-scale\)\)/);
  });

  it("as quatro opcoes tem escala propria", () => {
    for (const opcao of ["sm", "md", "lg", "xl"]) {
      expect(hook, `escala de ${opcao}`).toMatch(new RegExp(`${opcao}: "[0-9.]+"`));
    }
  });

  it("a escala e gravada no elemento raiz", () => {
    expect(hook).toContain('"--font-scale"');
    expect(hook).toContain("root.style.setProperty");
  });
});
