import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PAGES = join(process.cwd(), "src/pages");

function paginas(): string[] {
  return readdirSync(PAGES, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".tsx"))
    .map((e) => join(PAGES, e.name));
}

describe("erro de carregamento padronizado no ErrorState", () => {
  it("nenhuma pagina voltou a usar EmptyState com variant=error", () => {
    const infratoras = paginas().filter((f) =>
      /variant="error"/.test(readFileSync(f, "utf8")),
    );
    expect(infratoras).toEqual([]);
  });

  it("toda pagina que importa ErrorState renderiza o componente", () => {
    const semUso = paginas().filter((f) => {
      const src = readFileSync(f, "utf8");
      return src.includes("common/ErrorState") && !src.includes("<ErrorState");
    });
    expect(semUso).toEqual([]);
  });

  it("as telas de erro nao usam reload solto como callback", () => {
    const infratoras = paginas().filter((f) =>
      /onRetry=\{window\.location\.reload\(\)\}/.test(readFileSync(f, "utf8")),
    );
    expect(infratoras).toEqual([]);
  });
});
