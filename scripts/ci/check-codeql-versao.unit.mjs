import { test } from "node:test";
import assert from "node:assert/strict";

import { avaliar } from "./check-codeql-versao.mjs";

const SHA_A = "536ab0cf61cdc964bbc218ac93b5274e7c297b2c";
const SHA_B = "819595899d1cfe1cc8699600736abce75d59edb3";

test("sem referencias nao levanta problema", () => {
  assert.deepEqual(avaliar([]), []);
});

test("init e analyze na mesma versao passa", () => {
  const refs = [
    { arquivo: "codeql.yml", acao: "init", sha: SHA_A, versao: "v4.39.7" },
    { arquivo: "codeql.yml", acao: "analyze", sha: SHA_A, versao: "v4.39.7" },
  ];
  assert.deepEqual(avaliar(refs), []);
});

test("init numa versao e analyze em outra reprova (caso da PR #1293)", () => {
  const refs = [
    { arquivo: "codeql.yml", acao: "init", sha: SHA_B, versao: "v4.39.6" },
    { arquivo: "codeql.yml", acao: "analyze", sha: SHA_A, versao: "v4.39.7" },
  ];
  const problemas = avaliar(refs);
  assert.equal(problemas.length, 2, problemas.join(" | "));
  assert.match(problemas[0], /2 SHAs diferentes/);
  assert.match(problemas[1], /versoes|comentarios/);
});

test("mesmo sha com comentario de versao divergente reprova", () => {
  const refs = [
    { arquivo: "codeql.yml", acao: "init", sha: SHA_A, versao: "v4.39.7" },
    { arquivo: "codeql.yml", acao: "analyze", sha: SHA_A, versao: "v4.39.6" },
  ];
  const problemas = avaliar(refs);
  assert.equal(problemas.length, 1);
  assert.match(problemas[0], /comentarios de versao divergentes/);
});

test("referencia sem comentario de versao reprova", () => {
  const refs = [
    { arquivo: "codeql.yml", acao: "init", sha: SHA_A, versao: null },
  ];
  const problemas = avaliar(refs);
  assert.equal(problemas.length, 1);
  assert.match(problemas[0], /sem comentario de versao/);
});