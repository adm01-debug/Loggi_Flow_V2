import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// github/codeql-action/init grava um arquivo de configuracao versionado no workspace e o
// github/codeql-action/analyze le esse arquivo. Versoes diferentes entre as duas acoes abortam o
// job com "Loaded a configuration file for version 'X', but running version 'Y'".
//
// Isso ja aconteceu de verdade: o Dependabot abriu a PR #1293 com o bump so do /analyze (4.39.6 ->
// 4.39.7) e, enquanto ela esteve na main, o CodeQL reprovou em todas as PRs do repositorio, porque
// cada PR avalia o merge com a main. O grupo `codeql-action` em .github/dependabot.yml impede a
// recaida; este gate existe para pegar a divergencia quando ela vier por edicao manual.
//
// Regra: todas as referencias uses: github/codeql-action/<acao>@<sha> do repositorio apontam para o
// mesmo sha, e o comentario de versao (# vX.Y.Z) tambem e unico.

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flagValue = (nome) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
};
const JSON_OUT = args.includes("--json");
const ROOT = path.resolve(
  flagValue("--root") ?? path.resolve(SCRIPT_DIR, "..", ".."),
);
const WORKFLOWS = path.join(ROOT, ".github", "workflows");

export const REFERENCIA = /uses:\s*github\/codeql-action\/([a-z-]+)@([0-9a-f]{40})\s*(?:#\s*(\S+))?/g;

export function coletarReferencias(dir) {
  let arquivos;
  try {
    arquivos = fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n));
  } catch {
    return [];
  }

  const achadas = [];
  for (const arquivo of arquivos.sort()) {
    const texto = fs.readFileSync(path.join(dir, arquivo), "utf8");
    for (const linha of texto.split(/\r?\n/)) {
      REFERENCIA.lastIndex = 0;
      let m;
      while ((m = REFERENCIA.exec(linha)) !== null) {
        achadas.push({ arquivo, acao: m[1], sha: m[2], versao: m[3] ?? null });
      }
    }
  }
  return achadas;
}

export function avaliar(referencias) {
  const problemas = [];
  if (referencias.length === 0) return problemas;

  const shas = new Set(referencias.map((r) => r.sha));
  if (shas.size > 1) {
    problemas.push(
      `referencias apontam para ${shas.size} SHAs diferentes: ${[...shas].join(", ")}`,
    );
  }

  const versoes = new Set(
    referencias.map((r) => r.versao).filter((v) => v !== null),
  );
  if (versoes.size > 1) {
    problemas.push(
      `comentarios de versao divergentes: ${[...versoes].join(", ")}`,
    );
  }

  for (const r of referencias) {
    if (r.versao === null) {
      problemas.push(
        `${r.arquivo}: ${r.acao}@${r.sha.slice(0, 8)} sem comentario de versao (# vX.Y.Z)`,
      );
    }
  }
  return problemas;
}

export function main() {
  const referencias = coletarReferencias(WORKFLOWS);
  const problemas = avaliar(referencias);

  if (JSON_OUT) {
    console.log(JSON.stringify({ total: referencias.length, referencias, problemas }, null, 2));
    return problemas.length === 0 ? 0 : 1;
  }

  if (referencias.length === 0) {
    console.log("[codeql-versao] OK: nenhuma referencia a github/codeql-action.");
    return 0;
  }

  if (problemas.length === 0) {
    const { sha, versao } = referencias[0];
    console.log(
      `[codeql-versao] OK: ${referencias.length} referencia(s) em ${sha.slice(0, 8)} (${versao}).`,
    );
    return 0;
  }

  console.error("[codeql-versao] referencias divergentes de github/codeql-action:");
  for (const p of problemas) console.error(`  ${p}`);
  for (const r of referencias) {
    console.error(`  ${r.arquivo}: ${r.acao}@${r.sha.slice(0, 8)} (${r.versao ?? "sem versao"})`);
  }
  console.error(
    "init e analyze precisam da MESMA versao. Alinhe as referencias em .github/workflows/codeql.yml e mantenha o grupo `codeql-action` em .github/dependabot.yml para o Dependabot nao separar o bump.",
  );
  return 1;
}

process.exitCode = main();