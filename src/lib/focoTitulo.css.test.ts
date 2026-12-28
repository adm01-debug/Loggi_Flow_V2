import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss, { type AtRule, type Rule } from "postcss";

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");

const regrasBase: Rule[] = [];
postcss.parse(css).walkAtRules("layer", (camada: AtRule) => {
  if (camada.params !== "base") return;
  camada.walkRules((regra) => {
    regrasBase.push(regra);
  });
});

const declaracoes = (regra: Rule | undefined) =>
  Object.fromEntries(
    (regra?.nodes ?? []).flatMap((no) =>
      no.type === "decl" ? [[no.prop, no.value]] : [],
    ),
  );

describe("titulo focado na troca de rota sem anel (E020)", () => {
  const titulo = regrasBase.findIndex(
    (regra) => regra.selector === 'h1[tabindex="-1"]:focus-visible',
  );

  it("tira contorno e anel do h1 que so recebe foco por codigo", () => {
    expect(declaracoes(regrasBase[titulo])).toEqual({
      outline: "none",
      "box-shadow": "none",
    });
  });

  it("vem depois do anel global, que segue valendo para o resto", () => {
    const global = regrasBase.findIndex((regra) => regra.selector === "*");
    expect(global).toBeGreaterThanOrEqual(0);
    expect(titulo).toBeGreaterThan(global);
    expect(regrasBase[global].toString()).toContain("focus-visible:ring-2");
  });
});
