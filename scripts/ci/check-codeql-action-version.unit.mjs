import { test } from "node:test";
import assert from "node:assert/strict";

import { checar, refs } from "./check-codeql-action-version.mjs";

const SHA_A = "536ab0cf61cdc964bbc218ac93b5274e7c297b2c"; // v4.39.7
const SHA_B = "819595899d1cfe1cc8699600736abce75d59edb3"; // v4.39.6

const init = (sha, tag) => `        uses: github/codeql-action/init@${sha}${tag ?? " # v4.39.7"}`;
const analyze = (sha, tag) => `        uses: github/codeql-action/analyze@${sha}${tag ?? " # v4.39.7"}`;

// Simula um checkout com um .github/workflows e roda o guard de verdade sobre ele.
async function rodarSobre(conteudo, nome = "codeql.yml") {
  const { mkdtemp, mkdir, writeFile } = await import("node:fs/promises");
  const os = await import("node:os");
  const path = await import("node:path");
  const raiz = await mkdtemp(path.join(os.tmpdir(), "codeql-"));
  await mkdir(path.join(raiz, ".github", "workflows"), { recursive: true });
  await writeFile(path.join(raiz, ".github", "workflows", nome), conteudo, "utf8");
  return checar(raiz);
}

test("init e analyze no mesmo sha passam", async () => {
  const problemas = await rodarSobre(`${init(SHA_A)}\n${analyze(SHA_A)}\n`);
  assert.deepEqual(problemas, []);
});

test("init em v4.39.6 e analyze em v4.39.7 reprova (o que derrubou toda PR em 27/12/2026)", async () => {
  const problemas = await rodarSobre(`${init(SHA_B)}\n${analyze(SHA_A)}\n`);
  assert.equal(problemas.length, 1);
  assert.match(problemas[0], /2 versoes diferentes/);
});

test("workflow com uma unica referencia nao e problema", async () => {
  assert.deepEqual(await rodarSobre(`${init(SHA_A)}\n`), []);
});

test("workflow sem codeql-action nao e problema", async () => {
  assert.deepEqual(await rodarSobre("name: x\njobs: {}\n"), []);
});

test("referencia sem comentario de versao reprova (bump invisivel na revisao)", async () => {
  const problemas = await rodarSobre(`${init(SHA_A, "")}\n${analyze(SHA_A)}\n`);
  assert.equal(problemas.length, 1);
  assert.match(problemas[0], /sem comentario de versao/);
});

test("refs() le o sha e a tag do comentario", () => {
  const lidos = refs(`${init(SHA_B, " # v4.39.6")}`);
  assert.deepEqual(lidos, [{ step: "init", sha: SHA_B, tag: "v4.39.6" }]);
});

test("refs() casa os 40 primeiros de sha longo, sem quebrar", () => {
  const longo = "a".repeat(64);
  assert.equal(refs(`${init(longo)}`)[0].sha, "a".repeat(40));
});
