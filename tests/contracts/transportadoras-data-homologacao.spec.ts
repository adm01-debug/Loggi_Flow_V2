import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// `transportadoras.data_homologacao` (timestamptz, default now()) existia sem
// nenhum escritor nem leitor em `src/`: a data era a do cadastro, nunca a da
// homologacao, e a tela nao mostrava desde quando a transportadora valia.
const PAGINA = join(process.cwd(), "src/pages/Transportadoras.tsx");
const src = readFileSync(PAGINA, "utf8");

// O contrato e sobre o codigo, nao sobre o prettier: comparar com espacos
// normalizados impede que reformatar o trecho derrube a CI por indentacao.
const plano = src.replace(/\s+/g, " ");
const tem = (trecho: string) => plano.includes(trecho.replace(/\s+/g, " "));

describe("Transportadoras: data_homologacao", () => {
  it("o formulário estampa a data só quando a homologação é ligada", () => {
    expect(
      tem("const virouHomologada = form.homologada && !selected.homologada;"),
    ).toBe(true);
    expect(
      tem(
        "...(virouHomologada\n              ? { data_homologacao: new Date().toISOString() }\n              : {}),",
      ),
    ).toBe(true);
  });

  it("a ação em massa estampa a data e não reescreve quem já era homologada", () => {
    expect(tem('.not("homologada", "is", true)')).toBe(true);
    expect(
      tem(
        "              homologada: true,\n              data_homologacao: new Date().toISOString(),",
      ),
    ).toBe(true);
  });

  it("desligar a homologação não apaga a data", () => {
    expect(tem(".update({ homologada: false }")).toBe(true);
    expect(tem("data_homologacao: null")).toBe(false);
  });

  it("o card mostra desde quando está homologada", () => {
    expect(tem("Homologada desde")).toBe(true);
    expect(tem("t.homologada && t.data_homologacao")).toBe(true);
  });
});
