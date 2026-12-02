# 6.4 — Feature flags / kill-switch

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: ADR 0005/0012.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Confirmado lendo o código: src/hooks/security/useFeatureFlags.tsx define useFeatureFlag/useFeatureFlags (linhas 4 e 23); grep em src/pages e src/components não acha nenhum consumidor, só o reexport em src/hooks/index.ts:55. supabase/functions/db-regression-monitor/index.ts:31 tem literalmente `const threshold = 100; // %` (linha confirmada). docs/adr/0005-observability-resilience.md:16 ainda diz 'controle remoto de funcionalidades sem necessidade de novo deploy'; docs/adr/0012-in-app-db-observability.md:19 ainda cita `db_regression_threshold_pct` como se fosse configurável. supabase/migrations/20260513140444_...sql:35-37 semeia as 3 flags (ai-assistant-v2, carrier-negotiation-ai, realtime-tracking-lalamove) sem nenhum leitor em código. `git log --oneline 99ca866..HEAD` para esses 4 arquivos não retornou nenhum commit.
- **Falta (2026-11-29)**: Igual à ficha do outro agente: ler db_regression_threshold_pct (numérico) em vez do 100 fixo, ou dar uma UI/leitor real às flags, ou reescrever os ADRs para não prometer isso.
- **Resolução (2026-12-02)**: as flags passaram a ter leitor e valor de verdade, sem DDL (a tabela
  `public.feature_flags` já tem `metadata jsonb` — conferido no snapshot do banco ao vivo,
  `origin/contexto:docs/contexto/supabase/tables/public/feature_flags.md`).
  1. `supabase/functions/_shared/featureFlags.ts` (novo): `readNumericFlag` e `isFlagDisabled`.
     `supabase/functions/db-regression-monitor/index.ts` trocou `const threshold = 100` pela leitura de
     `metadata.threshold_pct` da flag `db_regression_threshold_pct`, com 100 só como padrão de queda.
     Também passou a ler o kill-switch na mesma query (1 ida ao banco em vez de 2).
  2. `src/lib/featureFlagValue.ts` (novo, espelho para o front) + teste
     `src/lib/featureFlagValue.test.ts` (6 casos) e `supabase/functions/_shared/featureFlags.test.ts`
     (4 casos Deno).
  3. `src/hooks/security/useFeatureFlags.tsx` ganhou `useFeatureFlagsAdmin` (lista com `metadata`,
     `toggleFlag`, `setMetadataNumber`) — antes o arquivo não tinha nenhum consumidor.
  4. `src/components/automation/FeatureFlagsManager.tsx` (novo) na aba **Automações** de
     `src/pages/Configuracoes.tsx`: lista as flags, liga/desliga por switch e edita o threshold
     numérico. Só aparece para admin (a RLS da tabela já restringe escrita a admin). Tem estado de
     carregando, de erro com "tentar de novo" e de lista vazia.
- **Efeito**: o dono passa a ligar/desligar e calibrar o alerta de regressão de query pela tela, sem
  novo deploy — que é o que o ADR 0005 e o ADR 0012 prometiam.
- **Verificado**: `npm run typecheck` limpo; `npx eslint` nos 5 arquivos sem erro nem aviso novo;
  `npx vitest run src/lib/featureFlagValue.test.ts` → 6 passed.
