import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';

/**
 * Os `contract.ts` das edge functions importam Zod de
 * `https://deno.land/x/zod@v3.22.4/mod.ts` (No Deno a URL resolve direto). Node
 * nao resolve URL remota, entao este hook troca a URL pelo Zod instalado no
 * `package.json` (v4, que tem `z.toJSONSchema`) — o gerador do OpenAPI le o
 * schema real, sem copiar nem reescrever nenhum contrato.
 */
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('https://deno.land/x/zod')) {
    const zod = fileURLToPath(new URL('../../node_modules/zod/index.js', import.meta.url));
    return { url: pathToFileURL(zod).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
