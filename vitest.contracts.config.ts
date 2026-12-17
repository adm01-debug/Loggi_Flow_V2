/**
 * Projeto Vitest dos contratos das edge functions (etapa 035).
 *
 * Separado do `vitest.config.ts` de proposito: aquele roda no `jsdom` com o
 * setup de React; aqui o ambiente e `node`, porque o codigo testado e o das edge
 * functions (Deno).
 *
 * LIMITE MEDIDO, de proposito nao mascarado: o Vitest/Vite 8 **nao resolve
 * especificador por URL** (`https://deno.land/...`, `https://esm.sh/...`) nem
 * aplica `resolve.alias` em arquivo importado por caminho RELATIVO — testado em
 * 2026-12-18 com `resolveId`/`alias`, os dois caminhos falham com "Only URLs with
 * a scheme in: file and data are supported by the default ESM loader".
 *
 * Por isso o teste de contrato importa o modulo alvo pelo caminho, e o stub de
 * URL fica em `tests/contracts/_harness/stubs.ts`: os testes que exercitam um
 * modulo de `_shared/` que importa URL passam **o stub por parametro** (ver
 * `idempotencyState.ts`, que ja recebe `createClient` opcional). Teste que nao
 * puder ser escrito assim nao entra aqui — melhor nao ter do que ter verde falso.
 */
import { defineConfig } from "vitest/config";
import resolveFora from "./tests/contracts/_harness/resolveFora.ts";

export default defineConfig({
  plugins: [resolveFora()],
  test: {
    name: "contratos",
    environment: "node",
    globals: true,
    include: [
      // `spec` fica de fora: os `*.spec.ts` de `tests/contracts/` sao da suite do
      // front (jsdom, alias `@/`), nao das edge functions.
      "tests/contracts/**/*.test.{ts,mts}",
      "supabase/functions/**/*.contract.test.ts",
    ],
    setupFiles: ["./tests/contracts/_harness/setup.ts"],
    exclude: ["node_modules", "dist", "tests/e2e"],
    testTimeout: 15000,
    hookTimeout: 10000,
  },
});