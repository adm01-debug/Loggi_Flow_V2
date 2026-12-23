/**
 * Testes do relatório de contratos (etapa 112).
 *
 * O risco do gerador não é gerar errado, é gerar **vazio**: um caminho relativo
 * trocado, um `existsSync` que sempre falha, e o documento passa a dizer que
 * ninguém tem contrato — falso e silencioso. Por isso os testes aqui rodam
 * contra uma árvore de mentira com funções conhecidas.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analisar, contarCasos, gerar } from './report.mjs';

function arvoreFalsa() {
  const raiz = mkdtempSync(join(tmpdir(), 'contratos-'));
  const functions = join(raiz, 'supabase/functions');
  // Com schema e teste.
  mkdirSync(join(functions, 'com-contrato'), { recursive: true });
  writeFileSync(join(functions, 'com-contrato/index.ts'), 'export default 1;\n');
  writeFileSync(join(functions, 'com-contrato/contract.ts'), 'export const v1 = {};\n');
  writeFileSync(
    join(functions, 'com-contrato/contract.test.ts'),
    'Deno.test("a", () => {});\nDeno.test("b", () => {});\n',
  );
  // Sem nada.
  mkdirSync(join(functions, 'sem-nada'), { recursive: true });
  writeFileSync(join(functions, 'sem-nada/index.ts'), 'export default 1;\n');
  // Com teste mas sem schema de arquivo.
  mkdirSync(join(functions, 'so-teste'), { recursive: true });
  writeFileSync(join(functions, 'so-teste/index.ts'), 'export default 1;\n');
  writeFileSync(join(functions, 'so-teste/contract.test.ts'), 'Deno.test("x", () => {});\n');
  // Diretório compartilhado: nunca entra como função.
  mkdirSync(join(functions, '_shared'), { recursive: true });
  writeFileSync(join(functions, '_shared/index.ts'), 'export default 1;\n');
  return { raiz, functions };
}

test('conta só Deno.test, não o comentário que cita Deno.test(', () => {
  const dir = mkdtempSync(join(tmpdir(), 'contratos-'));
  const arquivo = join(dir, 'a.test.ts');
  writeFileSync(arquivo, '// Deno.test( no comentário\nDeno.test("um", () => {});\n');
  assert.equal(contarCasos(arquivo), 1);
  rmSync(dir, { recursive: true, force: true });
});

test('analisa a árvore: _shared fica fora, schema e casos são medidos', () => {
  const { raiz, functions } = arvoreFalsa();
  const linhas = analisar(functions, raiz);
  assert.deepEqual(
    linhas.map((l) => l.nome),
    ['com-contrato', 'sem-nada', 'so-teste'],
  );
  const comContrato = linhas.find((l) => l.nome === 'com-contrato');
  assert.equal(comContrato.schema, 'supabase/functions/com-contrato/contract.ts');
  assert.deepEqual(comContrato.testes, ['supabase/functions/com-contrato/contract.test.ts']);
  assert.deepEqual(comContrato.versoes, ['v1']);
  assert.equal(comContrato.casos, 2);
  assert.equal(linhas.find((l) => l.nome === 'sem-nada').casos, 0);
});

test('o relatório lista as funções sem schema nem teste na seção de lacunas', () => {
  const { raiz, functions } = arvoreFalsa();
  const texto = gerar(analisar(functions, raiz));
  assert.match(texto, /\| Funções \| 3 \|/);
  assert.match(texto, /- `sem-nada`/);
  assert.doesNotMatch(texto, /- `com-contrato`/);
  assert.match(texto, /\| `com-contrato` \| sim \| v1 \| 2 \| nao \|/);
});
