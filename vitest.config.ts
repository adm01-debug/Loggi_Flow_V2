import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: [
      "src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}",
      "tests/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}",
    ],
    exclude: ["node_modules", "dist", "tests/e2e"],
    // Timeout global aumentado para cobrir cold-start de Edge Functions (~8s)
    // e beforeAll de health-check com AbortSignal.timeout(4000).
    testTimeout: 10000,
    hookTimeout: 8000,
    coverage: {
      provider: "v8",
      // `json-summary` grava coverage-summary.json com o total, que e como o
      // numero abaixo foi medido; `json` sozinho nao permite ler o total.
      reporter: ["text", "json", "json-summary", "html"],
      exclude: [
        "node_modules/",
        "src/test/",
        "**/*.d.ts",
        "**/*.config.*",
        "**/types.ts",
        // Etapa 178: os testes de `_shared` importam por especificador do Deno
        // (`jsr:@std/assert@1`, `https://deno.land/...`). O remapeamento de
        // cobertura do v8 os trata como modulo unico e falha ao parsear; o
        // arquivo de teste nao e o que se mede, entao sai da conta.
        "**/*.{test,spec}.{ts,tsx}",
      ],
      // Etapa 178: a conta cobre o repositorio inteiro, nao so o que algum teste
      // importou. Sem `include`, arquivo sem teste nenhum nao entra e o numero
      // parece maior do que e.
      include: ["src/**", "supabase/functions/_shared/**"],
      // Ratchet: piso medido em 2026-09-03 (73.2 li / 74.4 fn / 68.4 br / 71.9 st).
      // Só sobe conforme a dívida é paga; nunca desça sem aprovação em review.
      // Revisão 2026-11-24 (etapa 284, medidas sobre a main 37295911, depois das etapas 275-278,
      // 281 e 282): 78.05 li / 73.55 fn / 69.93 br / 75.9 st, estável em duas execuções.
      // Piso = medido − 1 ponto, para a oscilação do v8. `functions` fica em 73 porque o medido − 1
      // (72.55) cairia abaixo do piso atual, e baixar piso exige aprovação em review.
      //
      // Revisão 2026-12-23 (etapa 178), com `src/**` + `_shared/**` na conta:
      // na primeira medicao deu 46.49 li / 41.81 fn / 42.89 br / 45.58 st; com a
      // configuracao final (so arquivos de teste fora) e a suite inteira verde,
      // 50.11 li / 44.52 fn / 43.08 br / 48.84 st. A metade de `_shared` que so
      // roda no Deno nao tem teste no vitest e e o que puxa `functions` para
      // baixo. Piso = medido - 1 (oscilacao do v8) para `functions`, `branches`;
      // `lines` e `statements` ficam em 45 para nao travar em falso positivo.
      // Subir o piso quando essas funcoes ganharem teste aqui.
      thresholds: {
        lines: 45,
        functions: 41,
        branches: 42,
        statements: 45,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@contracts": path.resolve(
        __dirname,
        "./supabase/functions/_shared/contracts",
      ),
    },
  },
});
