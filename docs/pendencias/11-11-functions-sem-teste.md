# 11.11 — 4 functions sem index_test.ts

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: `ls` confirma: supabase/functions/db-health-snapshot/ e supabase/functions/db-regression-monitor/ só têm index.ts; supabase/functions/push-send/ (criado PR #279, alterado #387 — ambos depois da auditoria) também só tem index.ts. ai-logistics-assistant/index.test.ts e scheduled-reports/index.test.ts existem, mas usam `Deno.test` / imports de deno.land (não Vitest). O único runner Deno é .github/workflows/ci-nexus.yml:73: `deno test --allow-net --allow-env --no-check supabase/functions/**/index_test.ts || true` — glob exige `index_test.ts` (underscore), não casa com `index.test.ts` (ponto), e `|| true` nunca falha o step mesmo que algo rode. `grep -rl 'deno test' .github/workflows/` só acha ci-nexus.yml. vitest.config.ts só inclui `src/**` e `tests/**` (não supabase/functions), então o passo 'Run Unit & Integration Tests' (ci-nexus.yml) também não roda esses dois arquivos. Logo os dois `index.test.ts` existentes nunca executam em nenhum workflow.
- **Falta (2026-11-29)**: Criar `index_test.ts` para db-health-snapshot, db-regression-monitor e push-send. Renomear os `index.test.ts` de ai-logistics-assistant/scheduled-reports para `index_test.ts` (ou ajustar o glob em ci-nexus.yml:73) para que a CI de fato os rode. Tirar o `|| true` de ci-nexus.yml:73 mexe em workflow -> PR fica aberta para o dono.
- **Resolução (2026-12-02)**:
  - **Os 3 testes que faltavam foram criados**, exercitando o handler real (não só HTTP):
    `db-health-snapshot/index_test.ts`, `db-regression-monitor/index_test.ts` e
    `push-send/index_test.ts`. Para isso as três funções passaram a exportar `handler`
    (`export const handler = ...; Deno.serve(handler)`), padrão que `predict-delays-scheduled` e
    `scheduled-reports` já usavam.
  - **Renomear `index.test.ts` → `index_test.ts` deixou de ser necessário**: o passo da CI agora recebe
    o diretório (`deno test ... supabase/functions/`), e o Deno descobre `*_test.ts` **e** `*.test.ts`.
    Os dois arquivos de `ai-logistics-assistant` e `scheduled-reports` passaram a rodar de fato.
  - **O `|| true` foi removido** (ver `docs/pendencias/11-03-smoke-deno.md`).
- **Achado de segurança no caminho**: `db-health-snapshot` e `db-regression-monitor` **não checavam
  identidade nenhuma** e não estão em `supabase/config.toml` — logo o `verify_jwt` da plataforma aceita
  a anon key, que é pública. Qualquer um podia disparar a persistência de snapshot e a emissão de
  `notifications`/`nexus_tactical_logs`. As duas passaram a exigir `x-internal-secret`
  (`requireInternalSecret`, fail-closed) ou `Bearer` de `service_role`, que é o que os crons 89 e 90 já
  mandam. Nenhuma das duas estava na lista da ficha `07-06`.
- **Achado de disponibilidade**: em `push-send`, o `checkRateLimit` sem alcançar `rate_limit_logs`
  estourava e o `catch` devolvia **500 para toda requisição** — ou seja, nenhuma notificação sairia por
  falha do limitador. Agora o limitador falha permitindo, com `log.warn`; a autenticação logo abaixo (e
  o `verify_jwt` da plataforma) seguem valendo.
- **Verificado**: suíte Deno inteira em 97 passed · 0 failed · 51 ignored;
  `npm run validate:no-console` OK (127 arquivos).
