import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { semEspaco } from "./_fonte";

// Ficha 01-05: `coletas`, `cotacoes_frete`, `logistica_reversa` e
// `transportadoras` têm coluna `version` e trigger `increment_version_column`,
// mas nenhuma tela mandava a versão no update — quem salvasse por último
// apagava a edição do outro em silêncio (o PostgREST não reclama de update que
// não casa: zero linha chega igual a sucesso).
//
// O travamento foi aplicado onde o formulário reescreve o registro INTEIRO. Em
// alternância de um campo só (`selecionada`, `homologada`, `status`) ele fica de
// fora de propósito: ali o último clique é a intenção, e o filtro de versão só
// geraria conflito falso entre dois usuários mexendo em campos diferentes.
const fonte = (p: string) =>
  semEspaco(readFileSync(join(process.cwd(), p), "utf8"));

const FORMULARIOS = [
  {
    arquivo: "src/components/coletas/PickupDialog.tsx",
    objeto: "pickup",
  },
  {
    arquivo: "src/pages/Transportadoras.tsx",
    objeto: "selected",
  },
];

describe("travamento otimista nos formulários de registro inteiro", () => {
  for (const { arquivo, objeto } of FORMULARIOS) {
    describe(arquivo, () => {
      const src = fonte(arquivo);

      it("pede a contagem de linhas afetadas", () => {
        expect(src).toContain('{count:"exact"}');
      });

      it("filtra pela versão lida, e só quando existe versão", () => {
        expect(src).toContain(`${objeto}.version==null`);
        expect(src).toContain(`.eq("version",${objeto}.version)`);
      });

      it("confere a contagem antes de dar o salvamento como feito", () => {
        expect(src).toContain("assertAtualizou(count)");
        expect(src).toContain('from"@/lib/conflitoVersao"');
      });
    });
  }

  it("a consulta de coletas carrega a coluna version (senão o filtro nunca casa)", () => {
    expect(fonte("src/pages/Coletas.tsx")).toContain("created_at,version,");
  });

  it("o tipo Coleta expõe version", () => {
    expect(fonte("src/components/coletas/types.ts")).toContain(
      "version?:number|null;",
    );
  });
});
