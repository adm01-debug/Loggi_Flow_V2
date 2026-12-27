#!/usr/bin/env node
/**
 * promo-tarefas-overlay — confere que o log das edges do kit promo-tarefas sai
 * pelo registrador do Loggi, que redige dado pessoal.
 *
 * Por que existe: sem `opts.logErro`, o kit cai em `console.error` cru, e o log
 * da function carrega dado pessoal. Ate o kit 0.19 a saida era reescrever a copia
 * (daqui o nome `overlay`). Desde o 0.20 todo o log do kit passa por
 * `registradorDe(opts.logErro)`, em `http.ts`, e a edge injeta o registrador:
 * o desvio do Loggi virou a injecao do `logErro` de `_shared/logger.ts`, e a
 * copia fica igual a do kit (o teste do proprio kit cobra o padrao dele).
 *
 * Reprova (saida 1) quando:
 *   - outro arquivo da copia, fora `http.ts`, passa a usar `console.*`;
 *   - uma edge cria handler do kit sem importar e injetar o `logErro`.
 *
 * Fluxo de atualizacao do kit:
 *   node <kit>/scripts/vendor-sync.mjs . --pastas=edge/_shared/promo-tarefas
 *   npm run validate:promo-tarefas          # trava da copia + esta conferencia
 *
 * So le; `--check` e aceito por compatibilidade.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FUNCOES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "supabase/functions");
const COPIA = "_shared/promo-tarefas";
/** Unico arquivo do kit que pode citar `console`: e onde o registrador injetado entra. */
const PONTO_UNICO = "http.ts";
const CRIA_HANDLER = /\bcriarHandler(?:Recebedor|Despachante|Inbox|Api)\s*\(/g;
const IMPORTA_LOG = /import\s*\{[^}]*\blogErro\b[^}]*\}\s*from\s*['"]\.\.\/_shared\/logger\.ts['"]/;

const semComentario = (texto) => texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const ler = (...partes) => semComentario(fs.readFileSync(path.join(FUNCOES, ...partes), "utf8"));

/** Texto entre os parenteses da chamada que abre em `inicio`. */
const argumentos = (texto, inicio) => {
  let nivel = 0;
  for (let i = inicio; i < texto.length; i += 1) {
    if (texto[i] === "(") nivel += 1;
    else if (texto[i] === ")" && (nivel -= 1) === 0) return texto.slice(inicio, i);
  }
  return texto.slice(inicio);
};

const problemas = [];

for (const nome of fs.readdirSync(path.join(FUNCOES, COPIA))) {
  if (!nome.endsWith(".ts") || nome.endsWith(".test.ts") || nome === PONTO_UNICO) continue;
  if (/\bconsole\b/.test(ler(COPIA, nome))) problemas.push(`${COPIA}/${nome}: console fora do registrador do kit`);
}

let edges = 0;
for (const entrada of fs.readdirSync(FUNCOES, { withFileTypes: true })) {
  if (!entrada.isDirectory() || entrada.name === "_shared") continue;
  if (!fs.existsSync(path.join(FUNCOES, entrada.name, "index.ts"))) continue;
  const texto = ler(entrada.name, "index.ts");
  if (!texto.includes(`${COPIA}/`)) continue;
  const chamadas = [...texto.matchAll(CRIA_HANDLER)];
  if (chamadas.length === 0) continue;
  edges += 1;
  if (!IMPORTA_LOG.test(texto)) problemas.push(`${entrada.name}: nao importa logErro de _shared/logger.ts`);
  for (const c of chamadas) {
    if (!/\blogErro\b/.test(argumentos(texto, c.index + c[0].length - 1))) {
      problemas.push(`${entrada.name}: ${c[0].slice(0, -1)} sem logErro (o log sairia sem redacao)`);
    }
  }
}
if (edges === 0) problemas.push("nenhuma edge do kit encontrada: a conferencia nao olhou nada");

if (problemas.length) {
  for (const p of problemas) console.error("promo-tarefas-overlay: " + p);
  process.exit(1);
}
console.log(`promo-tarefas-overlay: ok (${edges} edge(s) com o log redigido)`);
