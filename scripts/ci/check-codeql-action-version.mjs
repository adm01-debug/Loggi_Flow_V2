import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flagValue = (nome) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
};
const ROOT = path.resolve(
  flagValue("--root") ?? path.resolve(SCRIPT_DIR, "..", ".."),
);

// Todo step de github/codeql-action no mesmo workflow tem que apontar para a mesma
// versao. Se init e analyze divergirem, o job morre com "Loaded a configuration file
// for version X, but running version Y" - foi o que derrubou o CodeQL de toda PR em
// 27/12/2026, quando o Dependabot subiu so o analyze para v4.39.7.
const REF = /github\/codeql-action\/([a-z-]+)@([0-9a-f]{40})\s*(?:#\s*(\S+))?/g;

export function refs(conteudo) {
  const achados = [];
  for (const linha of conteudo.split("\n")) {
    REF.lastIndex = 0;
    let m;
    while ((m = REF.exec(linha)) !== null) {
      achados.push({ step: m[1], sha: m[2], tag: m[3] ?? "" });
    }
  }
  return achados;
}

export function checar(root = ROOT) {
  const pasta = path.join(root, ".github", "workflows");
  const problemas = [];
  if (!fs.existsSync(pasta)) return problemas;
  for (const nome of fs.readdirSync(pasta)) {
    if (!nome.endsWith(".yml") && !nome.endsWith(".yaml")) continue;
    const rel = `.github/workflows/${nome}`;
    const achados = refs(fs.readFileSync(path.join(pasta, nome), "utf8"));
    if (achados.length < 2) continue;
    const shas = [...new Set(achados.map((a) => a.sha))];
    if (shas.length > 1) {
      const detalhe = achados
        .map((a) => `  ${a.step}@${a.sha.slice(0, 12)} ${a.tag}`)
        .join("\n");
      problemas.push(
        `${rel}: github/codeql-action em ${shas.length} versoes diferentes.\n${detalhe}`,
      );
    }
    // Sem o comentario de versao um bump do Dependabot fica invisivel na revisao.
    for (const a of achados) {
      if (!a.tag) {
        problemas.push(
          `${rel}: ${a.step}@${a.sha.slice(0, 12)} sem comentario de versao (# vX.Y.Z)`,
        );
      }
    }
  }
  return problemas;
}

const problemas = checar();
if (problemas.length) {
  console.error("[codeql-versao] reprovado:");
  for (const p of problemas) console.error(`  ${p}`);
  console.error(
    "\n[codeql-versao] init e analyze tem de usar o MESMO sha. Atualize as duas linhas juntas.",
  );
  process.exit(1);
}
console.log("[codeql-versao] OK: github/codeql-action com uma unica versao por workflow");