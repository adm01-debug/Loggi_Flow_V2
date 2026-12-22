/**
 * Testes do leitor/emissor YAML usado pelo gerador do OpenAPI (etapa 079).
 *
 * O que importa e o parser concordar com `yaml`/`js-yaml` no arquivo real e o
 * emissor fazer round-trip. Os casos abaixo sao os que quebraram durante o
 * desenvolvimento — cada um fica para nao voltar.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerYaml, emitirYaml } from './yaml.mjs';

test('mapa em fluxo com chave cotada', () => {
  assert.deepEqual(lerYaml("responses: { '200': { description: OK } }"), {
    responses: { 200: { description: 'OK' } },
  });
});

test('mapa em fluxo aninhado: a virgula do nivel externo ainda divide', () => {
  assert.deepEqual(lerYaml("r: {'200': { a: 1 }, '401': { b: 2 }}"), {
    r: { 200: { a: 1 }, 401: { b: 2 } },
  });
});

test('dois pontos dentro de aspa nao viram separador', () => {
  assert.deepEqual(lerYaml("x: {'a: b': 'c, d'}"), { x: { 'a: b': 'c, d' } });
});

test('lista em fluxo com mapas', () => {
  assert.deepEqual(lerYaml('security: [{ ApiKey: [] }]'), { security: [{ ApiKey: [] }] });
});

test('item de lista com chave cotada vira mapa, nao texto', () => {
  assert.deepEqual(lerYaml("parameters:\n  - '$ref': '#/components/parameters/X'\n"), {
    parameters: [{ $ref: '#/components/parameters/X' }],
  });
});

test('bloco literal e descricao com varios paragrafos', () => {
  const y = lerYaml('description: |\n  linha 1\n\n  linha 3\n');
  assert.equal(y.description, 'linha 1\n\nlinha 3\n');
});

test('virgula em escalar plano de fluxo divide (igual ao yaml/js-yaml)', () => {
  // `openapi.yaml` tinha `{ description: Leitura aceita (ou duplicada, por idempotencia) }`
  // e o `yaml`/`js-yaml` liam isso como DUAS chaves. O parser replica o
  // comportamento real de proposito; o arquivo foi corrigido com aspas.
  assert.throws(
    () => lerYaml("r: { description: Leitura aceita (ou duplicada, por idempotencia) }"),
    /sem ':'/,
    'sem aspas, o texto com virgula e lido como chave invalida (como no yaml/js-yaml)',
  );
  assert.deepEqual(lerYaml("r: { description: 'Leitura aceita (ou duplicada, por idempotencia)' }"), {
    r: { description: 'Leitura aceita (ou duplicada, por idempotencia)' },
  });
});

test('round-trip: ler -> emitir -> ler preserva a arvore do openapi real', () => {
  const original = lerYaml(readFileSync('docs/api/openapi.manual.yaml', 'utf8'));
  const devolta = lerYaml(emitirYaml(original));
  assert.deepEqual(devolta, original);
});

test('emissor escapa aspa simples e numero que e texto', () => {
  const arv = { a: "tem 'aspa'", b: '200', c: 'texto com: dois pontos', d: 'simples', e: [1, 'x'] };
  assert.deepEqual(lerYaml(emitirYaml(arv)), arv);
});
