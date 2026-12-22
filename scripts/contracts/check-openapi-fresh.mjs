#!/usr/bin/env node
/**
 * Gate de frescor do OpenAPI (etapa 080): falha se `docs/api/openapi.yaml`
 * commitado nao for igual ao que `gen-openapi.mjs` gera a partir do manual +
 * dos contratos.
 *
 * Compara a ARVORE (chave por chave), nao os bytes: reformulacao de espaco ou
 * de aspas nao reprova, so mudanca de conteudo. A diferenca e listada com o
 * caminho exato para o conserto ser obvio.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerYaml } from './yaml.mjs';
import { gerar, RAIZ, GERADO } from './gen-openapi.mjs';

/** Lista de caminhos onde `a` e `b` divergem (vazio = iguais). */
export function diferencas(a, b, caminho = '$', saida = []) {
  if (Object.is(a, b)) return saida;
  const objeto = (v) => v !== null && typeof v === 'object';
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) {
      saida.push(`${caminho}: tipo diferente (${Array.isArray(a) ? 'lista' : typeof a} != ${Array.isArray(b) ? 'lista' : typeof b})`);
      return saida;
    }
    if (a.length !== b.length) saida.push(`${caminho}: ${a.length} itens != ${b.length} itens`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) diferencas(a[i], b[i], `${caminho}[${i}]`, saida);
    return saida;
  }
  if (objeto(a) && objeto(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(k in a)) saida.push(`${caminho}.${k}: sobrou (so no gerado)`);
      else if (!(k in b)) saida.push(`${caminho}.${k}: sumiu (so no commitado)`);
      else diferencas(a[k], b[k], `${caminho}.${k}`, saida);
    }
    return saida;
  }
  saida.push(`${caminho}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
  return saida;
}

export async function verificar(raiz = RAIZ) {
  const esperado = lerYaml(readFileSync(join(raiz, GERADO), 'utf8'));
  const atual = lerYaml(await gerar(raiz));
  return diferencas(esperado, atual);
}

async function main() {
  const difs = await verificar();
  if (difs.length === 0) {
    console.log('openapi.yaml confere com o gerado (manual + contratos)');
    return;
  }
  console.error(`openapi.yaml DESATUALIZADO: ${difs.length} diferenca(s). Rode \`npm run openapi:gen\`.`);
  for (const d of difs.slice(0, 20)) console.error(`  - ${d}`);
  if (difs.length > 20) console.error(`  ... e mais ${difs.length - 20}`);
  process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
