#!/usr/bin/env node
/**
 * promo-tarefas-overlay — reaplica o desvio local da copia vendor do promo-tarefas
 * e reescreve os hashes do `.promo-tarefas.lock`.
 *
 * Por que existe: o kit usa `console.error` como fallback dos `opts.logErro` das
 * edges e o gate `scripts/validate-no-console.mjs` deste repositorio proibe
 * `console.*` em `supabase/functions` (o log da function carrega dado pessoal).
 * O Loggi mantem o fallback apontando para `_shared/logger.ts`, que redige PII.
 * Sem este script, cada `vendor-sync` reintroduz o `console.error` e o gate
 * derruba a CI.
 *
 * Fluxo de atualizacao do kit:
 *   node <kit>/scripts/vendor-sync.mjs . --pastas=edge/_shared/promo-tarefas
 *   node scripts/promo-tarefas-overlay.mjs          # reaplica o desvio + lock
 *   node scripts/check-promo-tarefas.mjs            # tem de dizer ok
 *
 * `--check` (CI) apenas verifica se o desvio continua aplicado e se o lock bate
 * com a copia.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOCK = path.join(RAIZ, ".promo-tarefas.lock");
const PASTA = "supabase/functions/_shared/promo-tarefas";
const CHAVE = "edge/_shared/promo-tarefas";

const LOG_PII = `import { log } from '../logger.ts';

// Fallback de log das edges deste kit, no lugar do registrador global cru: o gate
// \`validate-no-console\` proibe acesso direto ao objeto de log em supabase/functions
// (PII no log da function). Usa o logger oficial de _shared, que redige PII.
// A costura \`opts.logErro\` continua: o teste injeta o proprio registrador.
export const logErroPadrao = (...partes: unknown[]) =>
  log.error('promo-tarefas: falha', { partes: partes.map(String) });
`;

const IMPORT_LOG = "import { logErroPadrao } from './log.ts';";
const CRU = "(opts.logErro ?? console.error)";

/** Arquivos criados pela copia (nao existem no kit). */
const CRIADOS = { "log.ts": LOG_PII };

/**
 * Trocas por arquivo, em ordem. O kit tem duas formas de fallback (`(...)` inline
 * e `const log = ...`), entao a troca e por ocorrencia de `console.error`.
 */
const TROCAS = {
  "api.ts": { importDe: "import { json, lerPostAssinado, UUID } from './http.ts';" },
  "eventos.ts": { importDe: "import { json, lerPostAssinado, type LogErro, motivoDoErro, registradorDe, UUID } from './http.ts';" },
  "inbox.ts": { importDe: "import { json, lerPostAssinado, type LogErro, motivoDoErro, registradorDe } from './http.ts';" },
};

const hashDoArquivo = (caminho) =>
  crypto
    .createHash("sha256")
    .update(fs.readFileSync(caminho).toString("binary").replace(/\r\n/g, "\n"), "binary")
    .digest("hex");

const listar = (pasta) => {
  const saida = [];
  const andar = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) andar(p);
      else if (e.isFile()) saida.push(path.relative(pasta, p).split(path.sep).join("/"));
    }
  };
  andar(pasta);
  return saida.sort();
};

/** Quantas vezes `trecho` aparece em `texto`. */
const ocorrencias = (texto, trecho) => texto.split(trecho).length - 1;

/** Aplica o desvio no texto do kit. Devolve `{ texto, problemas }`. */
const aplicar = (nome, texto) => {
  const { importDe } = TROCAS[nome];
  const problemas = [];
  // Ja desviado (o import existe): aplicar de novo seria no-op. E o estado normal
  // quando o `vendor-sync` nao mudou estes arquivos, entao nao e problema.
  if (ocorrencias(texto, IMPORT_LOG) === 1) return { texto, problemas };
  if (ocorrencias(texto, importDe) !== 1) {
    problemas.push(`${nome}: o kit mudou a linha de import (${JSON.stringify(importDe)})`);
  }
  const crus = ocorrencias(texto, "console.error");
  if (crus === 0) problemas.push(`${nome}: o kit nao tem mais console.error para trocar (desvio obsoleto?)`);
  if (problemas.length) return { texto, problemas };
  const saida = texto
    .replace(importDe, `${importDe}\n${IMPORT_LOG}`)
    .replaceAll(CRU, "(opts.logErro ?? logErroPadrao)")
    .replaceAll("const log = opts.logErro ?? console.error;", "const log = opts.logErro ?? logErroPadrao;");
  return { texto: saida, problemas };
};

/** Confere se o desvio esta aplicado e se nao sobrou `console.error`. */
const conferir = (nome, texto) => {
  const problemas = [];
  if (ocorrencias(texto, IMPORT_LOG) !== 1) problemas.push(`${nome}: import de logErroPadrao ausente`);
  const crus = ocorrencias(texto, "console.error");
  if (crus !== 0) problemas.push(`${nome}: ${crus} console.error cru(s) — desvio nao aplicado`);
  return problemas;
};

const somenteConferencia = process.argv.includes("--check");
const raizDaCopia = path.join(RAIZ, PASTA);
const problemas = [];

for (const [nome, texto] of Object.entries(CRIADOS)) {
  const caminho = path.join(raizDaCopia, nome);
  const atual = fs.existsSync(caminho) ? fs.readFileSync(caminho, "utf8") : null;
  if (somenteConferencia) {
    if (atual !== texto) problemas.push(`${PASTA}/${nome}: desvio do Loggi ausente ou alterado`);
  } else if (atual !== texto) {
    fs.writeFileSync(caminho, texto, "utf8");
  }
}

for (const nome of Object.keys(TROCAS)) {
  const caminho = path.join(raizDaCopia, nome);
  if (!fs.existsSync(caminho)) {
    problemas.push(`${PASTA}/${nome}: arquivo do kit sumiu`);
    continue;
  }
  let texto = fs.readFileSync(caminho, "utf8");
  if (somenteConferencia) {
    problemas.push(...conferir(nome, texto));
    continue;
  }
  if (ocorrencias(texto, "console.error") === 0) continue; // ja aplicado
  const resultado = aplicar(nome, texto);
  problemas.push(...resultado.problemas);
  if (!resultado.problemas.length && resultado.texto !== texto) fs.writeFileSync(caminho, resultado.texto, "utf8");
}

if (problemas.length) {
  for (const p of problemas) console.error("promo-tarefas-overlay: " + p);
  console.error("promo-tarefas-overlay: ajuste TROCAS a copia nova do kit antes de gravar o lock.");
  process.exit(1);
}

const lock = JSON.parse(fs.readFileSync(LOCK, "utf8"));
const registro = lock.pastas?.[CHAVE];
if (!registro) {
  console.error(`promo-tarefas-overlay: lock sem a pasta ${CHAVE}`);
  process.exit(1);
}

const arquivos = {};
for (const rel of listar(raizDaCopia)) arquivos[rel] = hashDoArquivo(path.join(raizDaCopia, rel));
const divergentes = Object.entries(registro.arquivos ?? {}).filter(([rel, h]) => arquivos[rel] !== h);
for (const rel of Object.keys(arquivos)) if (!(rel in (registro.arquivos ?? {}))) divergentes.push([rel, null]);

if (somenteConferencia) {
  for (const [rel] of divergentes) console.error(`promo-tarefas-overlay: ${PASTA}/${rel} fora do lock (rode o overlay)`);
  if (divergentes.length) process.exit(1);
} else {
  const total = crypto.createHash("sha256");
  for (const [rel, h] of Object.entries(arquivos)) total.update(`${rel}\0${h}\n`);
  registro.arquivos = arquivos;
  registro.hash = total.digest("hex");
  lock.desvios = [
    {
      pasta: PASTA,
      motivo:
        "gate validate-no-console: console.error do kit trocado por logErroPadrao (_shared/logger.ts, que redige PII)",
      arquivos: Object.keys(TROCAS).concat(Object.keys(CRIADOS)),
    },
  ];
  lock.aviso =
    "Gerado pelo vendor-sync do adm01-debug/promo-tarefas e ajustado por scripts/promo-tarefas-overlay.mjs (desvio do Loggi em `desvios`).";
  fs.writeFileSync(LOCK, JSON.stringify(lock, null, 2) + "\n", "utf8");
}

console.log(
  `promo-tarefas-overlay: ok (versao ${lock.versao}, desvio em ${Object.keys(TROCAS).length + Object.keys(CRIADOS).length} arquivo(s))`,
);
