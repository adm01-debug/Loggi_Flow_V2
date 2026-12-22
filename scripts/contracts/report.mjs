#!/usr/bin/env node
/**
 * Relatório de contratos das edge functions (etapa 112).
 *
 * Gera `docs/api/CONTRATOS_STATUS.md` a partir do estado real do disco: para
 * cada função em `supabase/functions/`, diz se tem schema de contrato
 * (`contract.ts`), teste de contrato e quantos casos ele cobre.
 *
 * Uso:
 *   node scripts/contracts/report.mjs            # escreve o arquivo
 *   node scripts/contracts/report.mjs --check    # falha se o arquivo estiver fora do lugar
 *
 * O modo `--check` é o gate de frescor: quem muda contrato e esquece de
 * regenerar vê a PR vermelha em vez de um documento que mente.
 *
 * O piso de casos é **informativo**, não bloqueante: a cobertura hoje é
 * parcial (o plano pede 7 casos por função, meta da fase 9–10 que ainda não
 * fechou). Transformar isso em erro agora quebraria toda PR sem corrigir nada.
 * O número aparece na tabela para a lacuna ficar visível.
 */
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const FUNCTIONS = join(RAIZ, 'supabase/functions');
const SAIDA = join(RAIZ, 'docs/api/CONTRATOS_STATUS.md');
const PISO_CASOS = 7;

function ler(caminho) {
  return existsSync(caminho) ? readFileSync(caminho, 'utf8') : '';
}

function semComentarios(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !/^\s*\/\//.test(l))
    .join('\n');
}

export function contarCasos(arquivo) {
  const s = semComentarios(ler(arquivo));
  // `Deno.test` casa também com o alternador `it|test`; tira as ocorrências de
  // Deno antes de contar o segundo padrão para o caso nao contar em dobro.
  const deno = (s.match(/\bDeno\.test\(/g) || []).length;
  const vitest = (s.replace(/\bDeno\.test\(/g, '').match(/\b(?:it|test)\(\s*["'`]/g) || []).length;
  return deno + vitest;
}

function funcoes(pasta) {
  return readdirSync(pasta)
    .filter((n) => n !== '_shared')
    .filter((n) => {
      try {
        return statSync(join(pasta, n, 'index.ts')).isFile();
      } catch {
        return false;
      }
    })
    .sort();
}

function versoes(arquivo) {
  const s = ler(arquivo);
  const achados = new Set();
  for (const m of s.matchAll(/export\s+const\s+(v\d+)\b/g)) achados.add(m[1]);
  for (const m of s.matchAll(/versions:\s*\[([^\]]*)\]/g)) {
    for (const v of m[1].matchAll(/["'`](v\d+)["'`]/g)) achados.add(v[1]);
  }
  return [...achados].sort();
}

export function analisar(pastaFuncoes = FUNCTIONS, raiz = RAIZ) {
  return funcoes(pastaFuncoes).map((nome) => {
    const dir = join(pastaFuncoes, nome);
    const schema = existsSync(join(dir, 'contract.ts'))
      ? join(dir, 'contract.ts')
      : existsSync(join(dir, 'contrato.ts'))
        ? join(dir, 'contrato.ts')
        : null;
    // `filter(existsSync)` passaria o INDICE como segundo argumento de
    // `existsSync` — cada teste era procurado em `join(dir, 0, ...)`.
    const testes = ['contract.test.ts', 'index.contract.test.ts']
      .map((f) => join(dir, f))
      .filter((f) => existsSync(f));
    const casos = testes.reduce((soma, t) => soma + contarCasos(t), 0);
    const usaWrapper = /\bwithContract\s*\(/.test(ler(join(dir, 'index.ts')));
    return {
      nome,
      schema: schema ? schema.slice(raiz.length + 1) : '',
      versoes: schema ? versoes(schema) : [],
      testes: testes.map((t) => t.slice(raiz.length + 1)),
      casos,
      usaWrapper,
    };
  });
}

function celulaSimNao(valor) {
  return valor ? 'sim' : 'nao';
}

export function gerar(linhas) {
  const total = linhas.length;
  const comSchema = linhas.filter((l) => l.schema).length;
  const comTeste = linhas.filter((l) => l.casos > 0).length;
  const comWrapper = linhas.filter((l) => l.usaWrapper).length;
  const noPiso = linhas.filter((l) => l.casos >= PISO_CASOS).length;
  const semNada = linhas.filter((l) => !l.schema && l.casos === 0);

  const out = [];
  out.push('# Status dos contratos das edge functions');
  out.push('');
  out.push('Documento gerado pela **etapa 112** do `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`.');
  out.push('Não edite à mão: rode `node scripts/contracts/report.mjs` (a CI reprova se o arquivo');
  out.push('estiver desatualizado — `--check`).');
  out.push('');
  out.push(`> Medido em ${new Date().toISOString().slice(0, 10)} sobre ${total} funções em \`supabase/functions/\`.`);
  out.push('');
  out.push('## Resumo');
  out.push('');
  out.push('| Métrica | Valor |');
  out.push('| --- | --- |');
  out.push(`| Funções | ${total} |`);
  out.push(`| Com schema de contrato (\`contract.ts\`) | ${comSchema} |`);
  out.push(`| Com teste de contrato | ${comTeste} |`);
  out.push(`| Com \`withContract\` no handler | ${comWrapper} |`);
  out.push(`| Com ${PISO_CASOS}+ casos de teste | ${noPiso} |`);
  out.push(`| Sem schema e sem teste | ${semNada.length} |`);
  out.push('');
  out.push('**O que o número significa:** schema é o único lugar que define o payload aceito;');
  out.push('sem ele a função aceita qualquer coisa e o erro só aparece longe (no banco, na');
  out.push('transportadora). Teste de contrato sem schema cobre a validação usada no handler,');
  out.push('mas não congela o formato. O piso de ' + PISO_CASOS + ' casos é a meta do plano e hoje é');
  out.push('informativo — a lacuna está listada abaixo.');
  out.push('');
  out.push('## Função por função');
  out.push('');
  out.push('| Função | Schema | Versões | Casos | `withContract` | Teste |');
  out.push('| --- | --- | --- | --- | --- | --- |');
  for (const l of linhas) {
    const teste = l.testes.length ? l.testes.map((t) => `\`${t.split('/').slice(-1)[0]}\``).join(', ') : '—';
    out.push(
      `| \`${l.nome}\` | ${celulaSimNao(l.schema)} | ${l.versoes.join(', ') || '—'} | ${l.casos} | ${celulaSimNao(l.usaWrapper)} | ${teste} |`,
    );
  }
  out.push('');
  out.push('## Lacunas');
  out.push('');
  if (semNada.length === 0) {
    out.push('Nenhuma função sem schema e sem teste.');
  } else {
    out.push('Funções sem schema e sem teste de contrato (as mudanças de payload aqui passam');
    out.push('despercebidas até quebrar em produção):');
    out.push('');
    for (const l of semNada) out.push(`- \`${l.nome}\``);
  }
  const abaixoDoPiso = linhas.filter((l) => l.casos < PISO_CASOS);
  out.push('');
  out.push(`Funções com menos de ${PISO_CASOS} casos (${abaixoDoPiso.length} de ${total}).`);
  out.push('');
  return out.join('\n');
}

function main() {
const conteudo = gerar(analisar());

if (process.argv.includes('--check')) {
  const atual = ler(SAIDA);
  // Compara sem a linha "Medido em", que muda todo dia sem mudar o conteúdo.
  const limpar = (s) => s.replace(/^> Medido em .*$/m, '');
  if (limpar(atual) !== limpar(conteudo)) {
    console.error('[contracts] CONTRATOS_STATUS.md desatualizado. Rode: node scripts/contracts/report.mjs');
    process.exit(1);
  }
  console.log('[contracts] CONTRATOS_STATUS.md em dia.');
} else {
  writeFileSync(SAIDA, conteudo, 'utf8');
  console.log(`[contracts] ${SAIDA.slice(RAIZ.length + 1)} gerado.`);
}
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
