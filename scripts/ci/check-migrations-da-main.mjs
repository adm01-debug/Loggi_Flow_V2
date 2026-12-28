#!/usr/bin/env node
/**
 * Migration que ja esta na main nao some nem muda: o banco registra a versao aplicada, e arquivo
 * alterado depois disso passa a contar outra historia. Correcao vai em migration nova.
 *
 * Substitui o numero de migrations que o AGENTS.md citava: toda PR de banco mexia na mesma linha.
 *
 * Base da comparacao:
 *   - CI: o primeiro pai do HEAD. Em PR e a main usada na juncao; em push na main, o commit anterior.
 *     Nao e a main de agora: a PR que esperou na fila reprovaria por migration que entrou depois.
 *   - local: onde o ramo saiu de origin/main.
 *
 * Sai 0 quando limpo, 1 quando alguma sumiu ou mudou, 2 quando nao deu para comparar.
 * `--root` existe para o teste rodar contra repo sintetico.
 */
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const i = process.argv.indexOf("--root");
const ROOT =
  i >= 0 && process.argv[i + 1]
    ? resolve(process.argv[i + 1])
    : resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const git = (...args) =>
  execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

try {
  const base = process.env.CI
    ? git("rev-parse", "--verify", "HEAD^1").trim()
    : git("merge-base", "origin/main", "HEAD").trim();
  // --no-renames: renomear conta como sumir, porque a versao aplicada perde o arquivo.
  const campos = git("diff", "--name-status", "--no-renames", "-z", base, "--", "supabase/migrations")
    .split("\0");
  const erros = [];
  for (let k = 0; k + 1 < campos.length; k += 2) {
    const [situacao, arquivo] = [campos[k], campos[k + 1]];
    if (situacao !== "A") erros.push(`${arquivo} ${situacao === "D" ? "sumiu" : "mudou de conteudo"}`);
  }
  for (const e of erros) console.error(`::error::[migrations-da-main] ${e}: crie uma migration nova em vez de mexer na que ja esta na main.`);
  if (erros.length === 0) console.log(`[migrations-da-main] OK: nenhuma migration de ${base.slice(0, 9)} sumiu ou mudou.`);
  process.exitCode = erros.length === 0 ? 0 : 1;
} catch (erro) {
  console.error(`::error::[migrations-da-main] nao deu para comparar com a main: ${String(erro.stderr || erro.message).trim()}`);
  process.exitCode = 2;
}
