import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
const bloco = css.slice(css.indexOf("ETAPA 128"));

describe("resposta ao toque (etapa 128)", () => {
  it("responde no toque, e nao so no fim da navegacao", () => {
    expect(bloco).toContain(":active");
    expect(bloco).toContain("transform: scale(0.97)");
    expect(bloco).toContain("filter: brightness(1.12)");
  });

  it("vale so em aparelho sem mouse, para nao mexer no clique do desktop", () => {
    expect(bloco).toContain("@media (hover: none)");
  });

  it("alcanca menu, botoes e botoes com papel de menu", () => {
    expect(bloco).toContain('a[href]');
    expect(bloco).toContain('button');
    expect(bloco).toContain('[role="button"]');
    expect(bloco).toContain('[role="menuitem"]');
  });
});
