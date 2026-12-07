import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  adminItems,
  gamificationItems,
  menuSections,
} from "./menuSections";

const ingles = ["Nexus", "Tactical", "Trail", "Settings", "Overview"];

const titulos = [
  ...gamificationItems.map((i) => i.title),
  ...adminItems.map((i) => i.title),
  ...menuSections.flatMap((s) => [
    s.title,
    ...s.items.map((i) => i.title),
  ]),
];

describe("idioma da navegação (etapa 193)", () => {
  it("o menu não mistura jargão em inglês", () => {
    const comIngles = titulos.filter((t) =>
      ingles.some((palavra) => t.includes(palavra)),
    );
    expect(comIngles).toEqual([]);
  });

  it("a página de frete não se chama Config Nexus", () => {
    const configuracoes = titulos.find((t) =>
      t.toLocaleLowerCase("pt-BR").includes("configuração de frete"),
    );
    expect(configuracoes).toBe("Configuração de Frete");
  });

  it("a auditoria de frete não fala Audit Trail", () => {
    const fonte = readFileSync(
      resolve(process.cwd(), "src/components/freight/FreightAudit.tsx"),
      "utf8",
    );
    expect(fonte).toContain("Últimas Alterações");
    expect(fonte).not.toContain("Audit Trail");
  });
});
