# 11.3 — Smoke Deno

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: .github/workflows/ci-nexus.yml:73 = `deno test --allow-net --allow-env --no-check supabase/functions/**/index_test.ts || true`, com o comentário '100% edge function coverage' na linha :66 imediatamente acima. `ls supabase/functions/*/index_test.ts | wc -l` = 37 arquivos. `git log 99ca866..HEAD -- .github/workflows/ci-nexus.yml` mostra só #223/#398/#430/#468/#469; nenhum remove o `|| true` (confirmado lendo o diff atual do arquivo, linha 73 intacta). docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:347 (etapa 111) ainda lista 'Deno para valer [CI → dono]: ci-nexus.yml:58: deno check, deno lint, deno test ... sem --no-check nem || true' como pendente — confirma que o próprio plano do dono não considera isso resolvido.
- **Falta (2026-11-29)**: Remover o `|| true` de ci-nexus.yml:73 e corrigir os index_test.ts que passarem a falhar; por tocar workflow de CI, a PR fica aberta aguardando o dono (regra AGENTS.md).
- **Resolução (2026-12-02)**: o `|| true` saiu e o gate passou a valer. O que estava por baixo dele,
  medido rodando a suíte de verdade (Deno 2.9.8 neste container):
  1. **Faltava `--allow-read`**: `_shared/webhookSignature.test.ts` lê o fonte das funções receptoras e
     morria com `NotCapable: Requires read access`.
  2. **O glob pegava só `*/index_test.ts`**: `_shared/*.test.ts`, `accuracy-*/\*_test.ts` e os
     `*.test.ts` por módulo nunca rodavam. Passando o diretório (`deno test ... supabase/functions/`) o
     Deno descobre todos os padrões.
  3. **34 arquivos falhavam sempre, por infraestrutura do teste, não por código**: começavam com
     `import "https://deno.land/std@0.208.0/dotenv/load.ts"`, que estoura no import sem `.env`
     (`NotCapable`) ou quando o `.env.example` lista variável ausente (`MissingEnvVarsError`). Trocados
     por `supabase/functions/_shared/smokeTarget.ts` (novo): os smoke tests contra instância real agora
     são **ignorados** quando não há `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY`, em vez de
     falhar. O módulo de propósito **não** cai em `SUPABASE_URL`/`SUPABASE_ANON_KEY`: `deno test` roda
     tudo no mesmo processo e dois testes (`scheduled-reports`, `ai-logistics-assistant`) fazem
     `Deno.env.set("SUPABASE_URL", ...)` no topo, o que ligaria os smoke tests por efeito colateral
     (aconteceu na primeira versão: 52 falhas).
  4. **2 falhas eram de verdade**, corrigidas: `scheduled-reports/index.ts` lia `SUPABASE_URL` em
     constante de módulo (congelada no import, antes de qualquer `Deno.env.set` — `import` é hoisted),
     agora lê por requisição; e `scheduled-reports/index.test.ts` mandava `title` onde
     `public.scheduled_reports` exige `name`, levando 422 em vez de 200.
- **Resultado medido**: `deno test --allow-net --allow-env --allow-read --no-check supabase/functions/`
  → **97 passed · 0 failed · 51 ignored**. `.github/workflows/ci-nexus.yml` passou a rodar exatamente
  esse comando, sem `|| true`.
- **Correção 2026-12-02 (depois do primeiro vermelho real)**: com o `|| true` fora, a CI reprovou com
  **3 falhas que não aparecem no Deno 2.x** — todas de `Leaks detected`, o sanitizador de recursos do
  Deno, e todas **pré-existentes**, escondidas pelo `|| true`:
  1. `db-health-weekly-report/index_test.ts` fazia `await import("./index.ts")` **dentro** do corpo do
     teste, então o listener do `Deno.serve` nascia durante o teste e nunca era fechado
     ("http was created during the test, but not cleaned up"). O arquivo passou a importar no topo e a
     função passou a exportar `handler` — o teste virou o contrato de auth de verdade (OPTIONS 200,
     401 sem segredo interno, 401 com segredo errado) em vez de só `assertEquals(typeof mod, "object")`.
  2. e 3. `_shared/idempotency.test.ts`: o servidor HTTP de teste é criado no topo do módulo, fora de
     qualquer teste, e encerrado no último — o sanitizador acusa "created before the test / completed
     during the test". Os dois testes afetados ganharam `sanitizeOps: false` e
     `sanitizeResources: false`, com comentário explicando por quê (padrão já usado em
     `scheduled-reports/index.test.ts`).
- **Validado na mesma versão da CI**: instalei o Deno **1.46.3** (`deno-version: v1.x` do
  `setup-deno@v2`) e rodei o comando exato do workflow →
  **103 passed · 0 failed · 52 ignored**. No Deno 2.9.8 o resultado é o mesmo.
