import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// `transportadoras.data_homologacao` (timestamptz, default now()) existia sem
// nenhum escritor nem leitor em `src/`: a data era a do cadastro, nunca a da
// homologacao, e a tela nao mostrava desde quando a transportadora valia.
const PAGINA = join(process.cwd(), "src/pages/Transportadoras.tsx");
const src = readFileSync(PAGINA, "utf8");

describe("Transportadoras: data_homologacao", () => {
  it("o formulário estampa a data só quando a homologação é ligada", () => {
    expect(src).toContain(
      "const virouHomologada = form.homologada && !selected.homologada;",
    );
    expect(src).toContain(
      "...(virouHomologada\n              ? { data_homologacao: new Date().toISOString() }\n              : {}),",
    );
  });

  it("a ação em massa estampa a data e não reescreve quem já era homologada", () => {
    expect(src).toContain('.not("homologada", "is", true)');
    expect(src).toContain(
      "              homologada: true,\n              data_homologacao: new Date().toISOString(),",
    );
  });

  it("desligar a homologação não apaga a data", () => {
    expect(src).toContain(".update({ homologada: false })");
    expect(src).not.toContain("data_homologacao: null");
  });

  it("o card mostra desde quando está homologada", () => {
    expect(src).toContain("Homologada desde");
    expect(src).toContain("t.homologada && t.data_homologacao");
  });
});
