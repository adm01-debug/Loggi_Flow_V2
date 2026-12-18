/**
 * Etapa 126: nenhum `useMutation` fica sem tratamento de erro.
 *
 * O aviso global (etapa 125) cobre o que escapou, mas ele só existe desde
 * agora; a regra aqui é local — toda mutação diz à tela o que falhou, para o
 * usuário saber se é para tentar de novo, corrigir o dado ou chamar alguém.
 *
 * Guard por leitura do código: um `useMutation({...})` sem `onError:` na
 * própria chamada quebra este teste. Quem herda tratamento de um `mutate`
 * externo declara isso no comentário `onError herdado`.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function arquivosFonte(raiz: string): string[] {
  const saida: string[] = [];
  for (const entrada of readdirSync(raiz)) {
    const caminho = join(raiz, entrada);
    if (statSync(caminho).isDirectory()) {
      saida.push(...arquivosFonte(caminho));
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entrada)) continue;
    if (/\.test\.|\.spec\./.test(entrada)) continue;
    saida.push(caminho);
  }
  return saida;
}

/** Recorta o objeto literal passado a `useMutation(` balanceando chaves. */
function blocoDaMutacao(texto: string, inicio: number): string {
  let profundidade = 0;
  for (let i = inicio; i < texto.length; i++) {
    const c = texto[i];
    if (c === "{") profundidade++;
    else if (c === "}") {
      profundidade--;
      if (profundidade === 0) return texto.slice(inicio, i + 1);
    }
  }
  return texto.slice(inicio);
}

describe("mutações com tratamento de erro (etapa 126)", () => {
  const pendentes: string[] = [];

  for (const arquivo of arquivosFonte("src")) {
    const texto = readFileSync(arquivo, "utf8");
    const regex = /useMutation(?:<[^>]*>)?\(\s*\{/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(texto)) !== null) {
      const corpo = blocoDaMutacao(texto, texto.indexOf("{", m.index));
      if (corpo.includes("onError:") || corpo.includes("onError herdado")) continue;
      const linha = texto.slice(0, m.index).split("\n").length;
      pendentes.push(`${arquivo}:${linha}`);
    }
  }

  it("todo useMutation declara onError (ou diz que herda)", () => {
    expect(pendentes).toEqual([]);
  });
});
