#!/usr/bin/env node
/**
 * Gera `docs/api/openapi.yaml` a partir de `docs/api/openapi.manual.yaml` + dos
 * contratos Zod das edge functions (etapa 079).
 *
 * O manual guarda o que e escrito por humano (resumo, respostas, seguranca,
 * descricao). O que e derivavel de codigo NAO fica escrito a mao: para cada
 * `supabase/functions/<fn>/contract.ts`, o `requestBody` sai do proprio schema
 * (`z.toJSONSchema`), entao o OpenAPI nao diverge do que a funcao aceita.
 *
 * Como os contratos importam Zod de `https://deno.land/x/zod@v3.22.4/mod.ts` e
 * rodam no Deno, aqui o `zod-hook.mjs` troca a URL pelo Zod do `package.json`
 * (v4) e o Node le o `.ts` direto (type stripping). Nada do contrato muda.
 *
 * Uso: `node scripts/contracts/gen-openapi.mjs` grava o arquivo.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { lerYaml, emitirYaml } from './yaml.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));

export const RAIZ = resolve(AQUI, '..', '..');
export const MANUAL = join('docs', 'api', 'openapi.manual.yaml');
export const GERADO = join('docs', 'api', 'openapi.yaml');

export function pascal(nome) {
  return nome
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join('');
}

export function funcoesComContrato(raiz = RAIZ) {
  const pasta = join(raiz, 'supabase', 'functions');
  return readdirSync(pasta, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
    .map((d) => d.name)
    .filter((n) => existsSync(join(pasta, n, 'contract.ts')))
    .filter((n) => !n.endsWith('.test'))
    .sort();
}

export async function carregarContratos(raiz = RAIZ) {
  register(pathToFileURL(join(AQUI, 'zod-hook.mjs')).href);
  const { z } = await import('zod');
  const contratos = [];
  for (const funcao of funcoesComContrato(raiz)) {
    const url = pathToFileURL(join(raiz, 'supabase', 'functions', funcao, 'contract.ts')).href;
    const mod = await import(url);
    // `v1OpenAPI` existe onde o `v1` e um objeto frouxo com `superRefine`
    // (lalamove-webhook, nexus-webhook-receiver): o schema publico daqueles e
    // a uniao dos ramos que o `superRefine` escolhe.
    const schema = mod.v1OpenAPI ?? mod.v1;
    if (!schema) throw new Error(`${funcao}/contract.ts nao exporta v1 nem v1OpenAPI`);
    const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });
    delete json.$schema;
    contratos.push({ funcao, schema: json });
  }
  return contratos;
}

/** Aplica os contratos sobre a arvore do manual (funcao pura, testavel). */
export function montar(manual, contratos) {
  const arv = structuredClone(manual);
  arv.components ??= {};
  arv.components.schemas ??= {};
  arv.components.requestBodies ??= {};
  for (const { funcao, schema } of contratos) {
    const nome = pascal(funcao);
    arv.components.schemas[`${nome}Input`] = schema;
    arv.components.requestBodies[nome] = {
      required: true,
      content: { 'application/json': { schema: { $ref: `#/components/schemas/${nome}Input` } } },
    };
  }
  return arv;
}

export async function gerar(raiz = RAIZ) {
  const manual = lerYaml(readFileSync(join(raiz, MANUAL), 'utf8'));
  const contratos = await carregarContratos(raiz);
  return emitirYaml(montar(manual, contratos));
}

async function main() {
  const texto = await gerar();
  writeFileSync(join(RAIZ, GERADO), texto, 'utf8');
  const arv = lerYaml(texto);
  console.log(
    `openapi.yaml gerado: ${Object.keys(arv.paths).length} paths, ` +
      `${Object.keys(arv.components.schemas).length} schemas, ` +
      `${Object.keys(arv.components.requestBodies).length} requestBodies`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
