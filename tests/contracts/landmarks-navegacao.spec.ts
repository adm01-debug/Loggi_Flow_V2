import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normaliza } from "./_fonte";

// Etapa 058 do plano de UX: um landmark por regiao, com nome unico. Duas `nav`
// aninhadas (layout + Breadcrumbs) faziam o leitor de tela anunciar a mesma
// regiao duas vezes; `<aside>` dentro de `<aside>` idem.
const ler = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("landmarks sem duplicacao (etapa 058)", () => {
  it("o layout nao envolve o breadcrumb em outro nav", () => {
    const layout = ler("src/components/layout/MainLayout.tsx");
    expect(layout.match(/<nav[\s>]/g) ?? []).toHaveLength(0);
    expect(normaliza(layout)).toContain("<Breadcrumbs");
    expect(normaliza(ler("src/components/common/Breadcrumbs.tsx"))).toContain(
      'aria-label="Breadcrumb"',
    );
  });

  it("a barra lateral e um unico nav com nome", () => {
    const sidebar = ler("src/components/layout/AppSidebar.tsx");
    expect(sidebar.match(/<aside[\s>]/g) ?? []).toHaveLength(0);
    expect(sidebar.match(/<nav[\s>]/g) ?? []).toHaveLength(1);
    const abertura = normaliza(sidebar).match(/<nav [^>]*>/)?.[0] ?? "";
    expect(abertura).toMatch(/aria-label="[^"]+"/);
  });

  it("o layout tem um unico main e um unico aside", () => {
    const layout = ler("src/components/layout/MainLayout.tsx");
    expect(layout.match(/<main[\s>]/g) ?? []).toHaveLength(1);
    expect(layout.match(/<aside[\s>]/g) ?? []).toHaveLength(1);
  });
});
