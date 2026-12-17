/**
 * Projeto Vitest dos contratos das edge functions (etapa 035).
 *
 * Separado do `vitest.config.ts` de proposito: aquele roda no `jsdom` com o
 * setup de React; aqui o ambiente e `node`, porque o codigo testado e o das edge
 * functions (Deno) e nao precisa de DOM.
 *
 * O alias de `zod` e o ponto delicado. As edges importam
 * `https://deno.land/x/zod@v3.22.4/mod.ts` direto (o `import_map.json` do Deno
 * so vale no Deno), entao sob o Vitest o mesmo modulo precisa ser o pacote npm.
 * O `package.json` esta no zod 4, e o codigo das edges usa a API que sobreviveu
 * (`z.object`, `z.string`, `.safeParse`). Onde a API mudou, o teste falha e
 * mostra o ponto — nao ha teste silenciosamente verde por alias errado.
 */
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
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
  resolve: {
    alias: [
      { find: /^https:\/\/deno\.land\/x\/zod@v3\.22\.4\/mod\.ts$/, replacement: "zod" },
      { find: /^zod$/, replacement: path.resolve(__dirname, "node_modules/zod") },
      { find: /^https:\/\/deno\.land\/std@([^/]+)\//, replacement: "" },
    ],
  },
});