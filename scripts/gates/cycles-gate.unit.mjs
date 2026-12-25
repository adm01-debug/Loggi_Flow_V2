// Teste do `scripts/cycles-gate.mjs` (etapa 181).
//
// O gate roda o madge do próprio repo. Aqui o `require('madge')` é trocado por
// um stub em `<tmp>/node_modules/madge`: o teste dita quais ciclos o grafo
// devolve (ou que ele explode) e confere o exit code. O repo real não é lido.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fixture, escreve, limpa, roda } from './helpers.mjs';

const STUB_MADGE = (corpo) => `module.exports = async () => ({
  circular: async () => (${corpo}),
});`;

function cenario(corpoStub) {
  const root = fixture('cycles-gate.mjs');
  escreve(root, 'src/a.ts', "import './b';\n");
  escreve(root, 'tsconfig.json', '{}\n');
  escreve(root, 'node_modules/madge/index.js', STUB_MADGE(corpoStub));
  return root;
}

test('sem ciclo: passa e diz que está limpo', () => {
  const root = cenario('[]');
  try {
    const r = roda(root, 'cycles-gate.mjs');
    assert.equal(r.status, 0, r.saida);
    assert.match(r.stdout, /Sem ciclo/);
  } finally {
    limpa(root);
  }
});

test('com ciclo: reprova e lista o caminho do ciclo', () => {
  const root = cenario(
    `[["components/map/MapboxMap.tsx", "components/map/mapboxMarkers.ts"]]`,
  );
  try {
    const r = roda(root, 'cycles-gate.mjs');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /1 ciclo/);
    assert.match(r.stderr, /MapboxMap\.tsx > components\/map\/mapboxMarkers\.ts/);
  } finally {
    limpa(root);
  }
});

test('madge que não carrega reprova o gate em vez de passar em silêncio', () => {
  const root = fixture('cycles-gate.mjs');
  escreve(root, 'src/a.ts', 'export const a = 1;\n');
  fs.mkdirSync(path.join(root, 'node_modules', 'madge'), { recursive: true });
  escreve(root, 'node_modules/madge/index.js', "throw new Error('boom');\n");
  try {
    const r = roda(root, 'cycles-gate.mjs');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /madge não rodou/);
  } finally {
    limpa(root);
  }
});
