import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Etapa 082 do plano de UX: o botao que executa acao destrutiva diz o que vai
// acontecer. "Confirmar", "Sim" e "OK" nao dizem nada sobre o efeito no dado.
const RAIZ = join(process.cwd(), "src");

function arquivosFonte(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivosFonte(caminho);
    return /\.(tsx?|jsx?)$/.test(nome) ? [caminho] : [];
  });
}

const fontes = arquivosFonte(RAIZ)
  .filter((caminho) => !/\.(test|spec)\./.test(caminho))
  .map((caminho) => ({
    rel: caminho.slice(process.cwd().length + 1).replace(/\\/g, "/"),
    texto: readFileSync(caminho, "utf8"),
  }));

/** Bloco equilibrado de `{...}` que comeca em `inicio` (posicao da chave de abertura). */
function blocoDeChaves(texto: string, inicio: number): string {
  let profundidade = 0;
  let i = inicio;
  while (i < texto.length) {
    if (texto[i] === "{") profundidade++;
    else if (texto[i] === "}") {
      profundidade--;
      if (profundidade === 0) return texto.slice(inicio, i + 1);
    }
    i++;
  }
  return texto.slice(inicio);
}

/** Chamadas `confirm({ ... })`, com a linha de cada uma. */
function chamadasDeConfirm(): { rel: string; linha: number; bloco: string }[] {
  const achados: { rel: string; linha: number; bloco: string }[] = [];
  for (const fonte of fontes) {
    const regex = /confirm\(\s*\{/g;
    let encontrado = regex.exec(fonte.texto);
    while (encontrado) {
      const inicio = fonte.texto.indexOf("{", encontrado.index);
      achados.push({
        rel: fonte.rel,
        linha: fonte.texto.slice(0, encontrado.index).split("\n").length,
        bloco: blocoDeChaves(fonte.texto, inicio),
      });
      encontrado = regex.exec(fonte.texto);
    }
  }
  return achados;
}

/** Botoes de confirmacao de um `AlertDialog` direto (sem passar pelo provider). */
function acoesDeAlertDialog(): { rel: string; linha: number; rotulo: string }[] {
  const achados: { rel: string; linha: number; rotulo: string }[] = [];
  for (const fonte of fontes) {
    const regex = /<AlertDialogAction\b/g;
    let encontrado = regex.exec(fonte.texto);
    while (encontrado) {
      const fimTag = fonte.texto.indexOf(">", encontrado.index);
      const fim = fonte.texto.indexOf("</AlertDialogAction>", fimTag);
      if (fim === -1) break;
      achados.push({
        rel: fonte.rel,
        linha: fonte.texto.slice(0, encontrado.index).split("\n").length,
        rotulo: fonte.texto.slice(fimTag + 1, fim).trim(),
      });
      encontrado = regex.exec(fonte.texto);
    }
  }
  return achados;
}

const ROTULOS_QUE_NAO_DIZEM_A_ACAO = [
  "Confirmar",
  "Sim",
  "OK",
  "Ok",
  "Excluir",
  "Deletar",
  "Remover",
  "Apagar",
  "Continuar",
];

describe("acao destrutiva com rotulo que diz o que acontece (etapa 082)", () => {
  it("todo confirm destrutivo informa o verbo da acao", () => {
    const semVerbo = chamadasDeConfirm()
      .filter((chamada) => /type\s*:\s*"(danger|critical)"/.test(chamada.bloco))
      .filter((chamada) => !/\b(verb|confirmText)\s*:/.test(chamada.bloco))
      .map((chamada) => `${chamada.rel}:${chamada.linha}`);
    expect(semVerbo).toEqual([]);
  });

  it("nenhum AlertDialogAction se chama so Confirmar, Sim ou OK", () => {
    const genericos = acoesDeAlertDialog()
      .filter((acao) => ROTULOS_QUE_NAO_DIZEM_A_ACAO.includes(acao.rotulo))
      .map((acao) => `${acao.rel}:${acao.linha} -> ${acao.rotulo}`);
    expect(genericos).toEqual([]);
  });

  it("o provider cai no verbo da acao antes do texto generico", () => {
    const provider = fontes.find((f) => f.rel === "src/components/common/ConfirmProvider.tsx");
    expect(provider?.texto).toContain('options?.verb || options?.confirmText || "Confirmar"');
  });

  it("a exclusao padrao ja nasce com o verbo Excluir", () => {
    const provider = fontes.find((f) => f.rel === "src/components/common/ConfirmProvider.tsx");
    expect(provider?.texto).toMatch(/confirmDelete[\s\S]{0,600}verb:\s*"Excluir"/);
  });
});
