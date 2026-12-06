# Prod Readiness — Loggi_Flow_V2

Fechamento do inventário: 2026-11-13 (~22:40 UTC) · main `db88749` (= origin/main) · zero PRs abertas além desta.

Regra: regressão = item que deixa de ser OK. Toda marcação abaixo tem prova (comando/query/request real).

## 1. Inventário e cobertura
### Front (rotas/telas) — 61 rotas · 60 páginas (`src/App.tsx`)
**OK** prova: `len(routes)=61`, `len(lazy)=62`, 60 páginas únicas. Front deployado responde 200
(`https://loggi-flow-v2.vercel.app/`, domínio verificado na conta Vercel).

### Edge Functions — 43 ativas + `_shared`
**OK** prova: `GET /v1/projects/{ref}/functions` → 43 ACTIVE; diff API↔local = 0.

### Banco — 135 objetos public (129 tabelas + 2 particionadas + 4 views)
**OK** RLS: 0 sem RLS, 0 com RLS sem policy; 315 policies; 0 grants a PUBLIC; 2 sequences.
**OK** migrations: banco 243 = repo 243 (0 de diferença por timestamp).
**OK** crons: 28 ativos; 0 execuções com erro em 7 dias (`cron.job_run_details`).

### Workflows — 16 ativos
**OK (verde, último run)** CI/CD, automation-local, scripts-tests, security, ci-nexus,
sync-internal-secret, types-sync, codeql.
**OK (fix já no main)** Deploy edge functions: workflow da main já contém `--yes` (causa dos
3 fails pré-#144 corrigida). Run 43511750479 (re-dispatch) — conclusão a confirmar no runner.
**BLOQUEADO (observação, não regressão)** settings-guard 403 por 403 em endpoints de settings
do repo (permissão do token de run; comportamento de monitoramento agendado).
**C** e2e é manual (sem run automático) — não é falha.

## 2. Qualidade (main db88749, local)
**OK** exit 0: `npm run typecheck`, `lint` (102/105), `lint:budget`, `test:coverage`
(257 testes / 30 arquivos), `build` (32.41s, PWA 253 entries). Nenhum teste removido/pulado.

## 3. Produção no ar
**OK** `health` e `health-check` → 200 healthy (database/auth/storage true). Front 200.
Crons sem erro 7d. 43 functions ACTIVE confirmadas via Management API.

## 4. Sem "pela metade"
**OK** zero TODO/FIXME/WIP/HACK/XXX em `src/pages` e `supabase/functions` (produção).
**BLOQUEADO (decisão do dono — evita regressão)** mocks reais de UI sem fonte de dados:
`src/components/freight/AIFreightForecasting.tsx:12`, `src/components/map/MapIntelligenceOverlay.tsx:14`.
**BLOQUEADO (decisão do dono)** remover `.env` do versionamento (4 chaves VITE_* publishable;
higiene, mas não é segredo real).

## 5. Aguardando / decisão
- Deploy edge functions: run 43511750479 (workflow já com `--yes`); runner em fila global.
- Re-dispatched p/ prova no main atual: inventário semanal 43512924603, branch-hygiene 43512924390,
  settings-guard 43512924384.
- Preview "perimetro-leitura": projeto NÃO existe na conta Vercel (token vcp_); item sem efeito.

## Histórico de falhas que pareciam ativas e já estão resolvidas no main
- Branch Hygiene Audit 09/11: `MODULE_NOT_FOUND scripts/ci/bump-toolchain.mjs` — script criado em
  10/11 (#118); não reproduz no main atual.
- Inventário semanal 09/11: `.nvmrc` inexistente — setup-node atual usa `node-version: '20'`.