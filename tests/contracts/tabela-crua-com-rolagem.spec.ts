/**
 * Etapa 152 do PLANO_UX_NAVEGACAO_200_ETAPAS: nenhuma tabela crua em tela
 * pequena.
 *
 * O padrao da etapa 150 e o `ResponsiveTable` (tabela no desktop, cartao no
 * celular). Sobraram no repositorio tabelas usadas como matriz ou planilha —
 * PermissionMatrix, DashboardExecutivo, InteligenciaFrete e a etiqueta de
 * impressao —, que nao podem virar cartao sem perder a comparacao entre
 * colunas. Para essas, a garantia e outra: a tabela fica dentro de um
 * container com rolagem horizontal, entao ela nunca corta o conteudo nem
 * empurra a tela.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const RAIZ = process.cwd();
const SRC = join(RAIZ, "src");

/** Fora desta lista: as tabelas de matriz/planilha podem continuar cruas,
 * desde que tenham rolagem horizontal. */
const DISPENSADOS = [
  join("src", "components", "ui"),
  join("src", "components", "labels", "LabelPreview.tsx"),
];

const dispensa = (arquivo: string) =>
  DISPENSADOS.some((d) => arquivo === d || arquivo.startsWith(d + sep));

function arquivosTsx(dir: string): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      saida.push(...arquivosTsx(caminho));
      continue;
    }
    if (!nome.endsWith(".tsx")) continue;
    if (/\.(test|spec)\.tsx$/.test(nome)) continue;
    saida.push(caminho);
  }
  return saida;
}

/** Linhas do arquivo com `<table` cru (nao `ResponsiveTable`). */
function linhasComTabelaCrua(fonte: string): number[] {
  const linhas = fonte.split("\n");
  const encontradas: number[] = [];
  linhas.forEach((linha, i) => {
    if (/<table[\s>]/.test(linha)) encontradas.push(i);
  });
  return encontradas;
}

/** A janela acima da tabela precisa declarar rolagem horizontal. */
function temRolagemAcima(fonte: string, indice: number): boolean {
  const linhas = fonte.split("\n");
  const inicio = Math.max(0, indice - 12);
  return linhas
    .slice(inicio, indice)
    .some((linha) => /overflow-x-auto|overflow-auto|ScrollArea/.test(linha));
}

const ARQUIVOS = arquivosTsx(SRC).filter((f) => !dispensa(relative(RAIZ, f)));

describe("tabela crua so com rolagem horizontal", () => {
  it("todo `<table>` cru esta dentro de um container com rolagem", () => {
    const problemas: string[] = [];
    for (const arquivo of ARQUIVOS) {
      const fonte = readFileSync(arquivo, "utf8");
      for (const indice of linhasComTabelaCrua(fonte)) {
        if (!temRolagemAcima(fonte, indice)) {
          problemas.push(`${relative(RAIZ, arquivo)}:${indice + 1}`);
        }
      }
    }
    expect(problemas).toEqual([]);
  });

  it("os arquivos fora da dispensa nao usam a lista de cartao (nao ha duplicata)", () => {
    // Guarda contra a tentacao de copiar o ResponsiveTable em outro arquivo:
    // a tabela responsiva e uma so.
    const copias = ARQUIVOS.filter((arquivo) => {
      if (arquivo.endsWith(join("common", "ResponsiveTable.tsx"))) return false;
      return /export function ResponsiveTable/.test(readFileSync(arquivo, "utf8"));
    });
    expect(copias).toEqual([]);
  });
});
