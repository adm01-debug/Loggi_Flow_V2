// Teste de scripts/ci/check-migrations-da-main.mjs em repositorio git sintetico.
// Rodar: node --test scripts/ci/check-migrations-da-main.unit.mjs
import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "check-migrations-da-main.mjs");
const temporarios = [];
after(() => temporarios.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

/** main com 2 migrations; `mexer` roda no ramo; depois a main ganha a 3 e o CI junta com a main de ANTES dela. */
function cenario(mexer) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "migrations-da-main-"));
  temporarios.push(raiz);
  const git = (...a) =>
    execFileSync("git", ["-C", raiz, "-c", "user.name=t", "-c", "user.email=t@exemplo.invalid", "-c", "commit.gpgsign=false", ...a], { stdio: "pipe" });
  const pasta = path.join(raiz, "supabase", "migrations");
  const gravar = (nome, texto) => fs.writeFileSync(path.join(pasta, nome), texto);
  const commit = (m) => { git("add", "-A"); git("commit", "-q", "--allow-empty", "-m", m); };
  fs.mkdirSync(pasta, { recursive: true });
  git("init", "-q", "-b", "main");
  gravar("1_a.sql", "select 1;");
  gravar("2_b.sql", "select 2;");
  commit("base");
  git("checkout", "-q", "-b", "ramo");
  mexer({ gravar, apagar: (n) => fs.rmSync(path.join(pasta, n)), renomear: (a, b) => fs.renameSync(path.join(pasta, a), path.join(pasta, b)) });
  commit("ramo");
  git("checkout", "-q", "-b", "juncao", "main");
  git("merge", "-q", "--no-ff", "-m", "PR na main", "ramo");
  git("checkout", "-q", "main");
  gravar("3_nova_na_main.sql", "select 3;");
  commit("entrou depois");
  git("update-ref", "refs/remotes/origin/main", "main");
  git("checkout", "-q", "juncao");
  return raiz;
}
function rodar(raiz, ci) {
  const env = { ...process.env, CI: ci ? "true" : "" };
  const r = spawnSync(process.execPath, [SCRIPT, "--root", raiz], { encoding: "utf8", env });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

for (const ci of [true, false]) {
  const onde = ci ? "CI" : "local";
  test(`${onde}: migration nova passa, mesmo com outra que entrou na main depois`, () => {
    const r = rodar(cenario(({ gravar }) => gravar("4_minha.sql", "select 4;")), ci);
    assert.equal(r.code, 0, r.out);
  });
  test(`${onde}: mudar, apagar ou renomear migration da main reprova, com o nome`, () => {
    for (const [mexer, esperado] of [
      [({ gravar }) => gravar("1_a.sql", "select 9;"), /1_a\.sql mudou de conteudo/],
      [({ apagar }) => apagar("2_b.sql"), /2_b\.sql sumiu/],
      [({ renomear }) => renomear("2_b.sql", "5_b.sql"), /2_b\.sql sumiu/],
    ]) {
      const r = rodar(cenario(mexer), ci);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, esperado);
    }
  });
}

test("sem historico para comparar, reprova em vez de passar calado", () => {
  const raiz = cenario(() => {});
  fs.rmSync(path.join(raiz, ".git"), { recursive: true, force: true });
  assert.equal(rodar(raiz, true).code, 2);
});
