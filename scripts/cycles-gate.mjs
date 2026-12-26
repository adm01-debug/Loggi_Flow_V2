#!/usr/bin/env node
/**
 * Gate de ciclo de import entre módulos de `src/`.
 *
 * Roda `madge --circular` e reprova quando existe ciclo. O ciclo não quebra o
 * build (o bundler resolve), mas cria módulo inicializado pela metade: um dos
 * lados recebe `undefined` na primeira avaliação e o defeito aparece longe do
 * import que o causou. Etapa 181: até 2026-12-24 o script `check-circular`
 * existia no package.json e nenhum workflow o chamava — 2 ciclos viviam no
 * repo (`MapboxMap ⇄ mapboxMarkers` e `useLogisticaReversaReal ⇄
 * logisticaReversaForm`) sem ninguém reprovar.
 *
 * Usa o `madge` do próprio `node_modules` (já era devDependency), sem depender
 * do binário estar no PATH do runner.
 */
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const existe = existsSync;

// Mesma leitura do script `check-circular` do package.json: só js/ts/tsx, e o
// tsconfig é opcional para o teste poder montar fixture sem ele.
const OPCOES = {
  fileExtensions: ['js', 'ts', 'tsx'],
  tsConfig: resolve(RAIZ, 'tsconfig.json'),
};

let resultado;
try {
  const madge = require('madge');
  const opcoes = existe(OPCOES.tsConfig) ? OPCOES : { fileExtensions: OPCOES.fileExtensions };
  const grafo = await madge(resolve(RAIZ, 'src'), opcoes);
  resultado = await grafo.circular();
} catch (erro) {
  // Ferramenta quebrada não pode passar por "sem ciclo": o gate reprova.
  console.error(`❌ madge não rodou: ${erro.message}`);
  process.exit(1);
}

if (resultado.length === 0) {
  console.log('✅ Sem ciclo de import em src/.');
  process.exit(0);
}

console.error(`❌ ${resultado.length} ciclo(s) de import em src/:`);
for (const ciclo of resultado) console.error(`   ${ciclo.join(' > ')}`);
console.error(
  'Quebre o ciclo movendo o tipo/função compartilhado para um módulo sem dependência de volta.',
);
process.exit(1);
