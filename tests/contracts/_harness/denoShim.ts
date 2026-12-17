/**
 * Shim de `Deno` para o Vitest (etapa 034 do PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md).
 *
 * As edge functions leem `Deno.env.get(...)`, usam `Deno.serve` quando rodam como
 * programa e importam por URL (`https://deno.land/...`, `npm:...`). Sob o Vitest
 * nada disso existe. Este arquivo cria o minimo para que um `index.ts` possa ser
 * **importado** — que e o que a etapa 033 destravou ao tirar o `serve()` do topo
 * do modulo.
 *
 * Regras:
 * - `Deno.env` delega a `process.env`; nada de valor fixo, senao o teste passa
 *   com segredo que o runtime nao tem.
 * - `Deno.serve` **lanca**: se algum arquivo ainda servir no topo do modulo, o
 *   teste falha com "este modulo ainda chama Deno.serve no topo" em vez de abrir
 *   uma porta na maquina de CI.
 * - `Deno.test` nao e emulado; os testes de contrato sao `*.contract.test.ts`
 *   escritos para o Vitest.
 */

type AmbienteDeTeste = Record<string, string | undefined>;

const ambiente: AmbienteDeTeste =
  (globalThis as { process?: { env?: AmbienteDeTeste } }).process?.env ?? {};

const shim = {
  env: {
    get: (nome: string): string | undefined => ambiente[nome],
    set: (nome: string, valor: string): void => {
      ambiente[nome] = valor;
    },
    delete: (nome: string): void => {
      delete ambiente[nome];
    },
    toObject: (): Record<string, string> =>
      Object.fromEntries(
        Object.entries(ambiente).filter(
          (par): par is [string, string] => typeof par[1] === "string",
        ),
      ),
  },
  serve: () => {
    throw new Error(
      "Deno.serve chamado durante o teste: este modulo ainda sobe o servidor no topo. " +
        "Etapa 033: exporte `handler` e sirva so sob `import.meta.main`.",
    );
  },
  args: [] as string[],
  cwd: (): string =>
    (globalThis as { process?: { cwd?: () => string } }).process?.cwd?.() ?? "/",
};

const alvo = globalThis as unknown as { Deno?: Partial<typeof shim> };

if (!alvo.Deno) {
  alvo.Deno = shim;
} else {
  // Ja existe (runtime Deno real ou outro shim): so completa o que falta.
  for (const [chave, valor] of Object.entries(shim)) {
    if ((alvo.Deno as Record<string, unknown>)[chave] === undefined) {
      (alvo.Deno as Record<string, unknown>)[chave] = valor;
    }
  }
}

export {};