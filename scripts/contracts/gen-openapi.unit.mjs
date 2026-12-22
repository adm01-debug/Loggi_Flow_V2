import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pascal, funcoesComContrato, carregarContratos, montar, RAIZ, MANUAL } from './gen-openapi.mjs';
import { diferencas } from './check-openapi-fresh.mjs';
import { lerYaml } from './yaml.mjs';

test('pascal converte o nome da funcao em nome de schema', () => {
  assert.equal(pascal('health'), 'Health');
  assert.equal(pascal('freight-quote-for-gifts'), 'FreightQuoteForGifts');
  assert.equal(pascal('nexus-webhook-receiver'), 'NexusWebhookReceiver');
});

test('funcoesComContrato ignora _shared e pastas sem contract.ts', () => {
  const lista = funcoesComContrato(RAIZ);
  assert.ok(lista.length > 0, 'nenhuma funcao com contract.ts encontrada');
  assert.ok(!lista.some((n) => n.startsWith('_')), 'pastas _ nao podem entrar');
  assert.ok(lista.every((n) => !n.endsWith('.test')), 'arquivo .test nao pode entrar');
  assert.deepEqual(lista, [...lista].sort(), 'a lista deve vir ordenada');
});

test('montar aplica os contratos sobre o manual sem mutar a entrada', () => {
  const manual = { paths: {}, components: {} };
  const contratos = [{ funcao: 'x-y', schema: { type: 'object', properties: { a: { type: 'string' } } } }];
  const arv = montar(manual, contratos);
  assert.deepEqual(arv, {
    paths: {},
    components: {
      schemas: { XYInput: { type: 'object', properties: { a: { type: 'string' } } } },
      requestBodies: {
        XY: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/XYInput' } } } },
      },
    },
  });
  assert.deepEqual(manual, { paths: {}, components: {} }, 'montar mutou o manual');
});

test('montar preserva components do manual que nao colidem', () => {
  const arv = montar(
    { paths: {}, components: { schemas: { Ok: { type: 'object' } }, responses: { Erro: { description: 'x' } } } },
    [],
  );
  assert.deepEqual(arv.components.schemas, { Ok: { type: 'object' } });
  assert.deepEqual(arv.components.responses, { Erro: { description: 'x' } });
  assert.deepEqual(arv.components.requestBodies, {});
});

test('carregarContratos converte os contract.ts reais em JSON Schema', async () => {
  const contratos = await carregarContratos(RAIZ);
  assert.ok(contratos.length > 0);
  for (const c of contratos) {
    assert.ok(!('$schema' in c.schema), `${c.funcao}: $schema nao deve ir para o yaml`);
    assert.equal(c.schema.type ?? 'object', 'object', `${c.funcao}: schema raiz deve ser objeto`);
  }
});

test('os requestBodies gerados cobrem todas as funcoes com contract.ts', async () => {
  const manual = lerYaml(readFileSync(join(RAIZ, MANUAL), 'utf8'));
  const arv = montar(manual, await carregarContratos(RAIZ));
  for (const funcao of funcoesComContrato(RAIZ)) {
    assert.ok(arv.components.requestBodies[pascal(funcao)], `${funcao}: requestBody faltando`);
  }
});

test('diferencas aponta o caminho exato de uma mudanca', () => {
  const dif = diferencas(
    { paths: { '/a': { get: { responses: { 200: { description: 'OK' } } } } } },
    { paths: { '/a': { get: { responses: { 200: { description: 'MUDOU' } } } } } },
  );
  assert.equal(dif.length, 1);
  assert.match(dif[0], /\$\.paths\.\/a\.get\.responses\.200\.description/);
  assert.match(dif[0], /MUDOU/);
});

test('diferencas ignora a ordem das chaves', () => {
  assert.deepEqual(diferencas({ a: 1, b: 2 }, { b: 2, a: 1 }), []);
});
