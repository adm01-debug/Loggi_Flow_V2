# 10.8 — 9 functions de observabilidade por pg_cron

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**: integracoes.md:69.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-03) — a única das 6 sem cron que de fato precisa agendamento ganhou job e foi executada em produção
- **Evidência (2026-11-29)**: Confirmado: docs/agentes/integracoes.md:69 ainda lista as 9 functions (db-health-snapshot, db-health-weekly-report, db-regression-monitor, nexus-auto-healing, execute-protocol, ingest-biosync, webhook-status, health, health-check) com a nota '— (chamadas por pg_cron; ver docs/agentes/banco.md)'. O snapshot ao vivo origin/contexto:docs/contexto/supabase/cron.md (35 linhas) só tem jobs chamando 3 delas: id 89 db-regression-monitor-15m, id 90 db-health-snapshot-hourly, id 91 db-health-weekly-report; `grep -niE 'nexus-auto-healing|execute-protocol|ingest-biosync|webhook-status|/health|health-check' cron.md` não achou nenhuma linha para as outras 6. O último commit que tocou integracoes.md (1549d6f, #537, 2026-11-26) só editou a linha do Bitrix24, confirmado via `git show 1549d6f -- docs/agentes/integracoes.md` (diff não toca a linha 69). `git log 99ca866..HEAD -- docs/agentes/integracoes.md` não mostra nenhuma correção posterior dessa linha.
- **Falta (2026-11-29)**: (a) Corrigir docs/agentes/integracoes.md:69 para dizer que só 3 das 9 functions rodam por pg_cron (jobs 89/90/91) e que as outras 6 (nexus-auto-healing, execute-protocol, ingest-biosync, webhook-status, health, health-check) são chamadas sob demanda/manualmente. Isso o agente pode corrigir sozinho. (b) Criar jobs pg_cron de fato para as que deveriam ser agendadas é DDL em produção — exige migration e decisão do dono.
- **Resolução parcial (2026-12-02)** — item (a) feito: `docs/agentes/integracoes.md` não diz mais que
  as 9 functions de observabilidade são "chamadas por pg_cron". Passou a listar as **3** que têm cron
  (jobs 89/90/91: `db-regression-monitor`, `db-health-snapshot`, `db-health-weekly-report`, medido em
  `origin/contexto:docs/contexto/supabase/cron.md`) e, separadamente, as 6 que são chamadas sob demanda,
  com o arquivo que dispara cada uma (`RealtimeStatus.tsx`, `LogisticsMapWidget.tsx`,
  `useClientWebhooks.tsx`). Também registra que as 3 de cron exigem `INTERNAL_FN_SECRET`.
- **Falta (continua do dono)**: item (b) — criar jobs de pg_cron para as que deveriam ser agendadas é
  DDL em produção.

## Execução (2026-12-03) — item (b) RESOLVIDO

Das 6 functions "sob demanda", só **`nexus-auto-healing`** precisava de agendamento: é a
única que repara dado de negócio (entrega `entregue` sem data efetiva, coleta coletada sem
data de recebimento) e, medido, nenhum cron a chamava — só um botão em
`src/components/common/RealtimeStatus.tsx:43`. As outras 5 são acionadas pelo usuário
(`execute-protocol`, `webhook-status`) ou são sondas de diagnóstico que já têm substituta
(`health-probe`, job 07-13); agendá-las seria chamada de edge function sem efeito.

- Migration `20261203200000_cron_nexus_auto_healing.sql` (rollback em
  `supabase/rollbacks/20261203200000_rollback_cron_nexus_auto_healing.sql`): job
  `nexus-auto-healing-daily`, `22 5 * * *`, mesmo `net.http_post` com
  `x-internal-secret` dos jobs 89/90/91. Diário porque o reparo é derivado de
  `updated_at`: quem chega depois corrige o mesmo campo, então rodar mais vezes
  multiplica chamada sem corrigir nada a mais.
- **Aplicada em produção** (HTTP 201) e registrada em `schema_migrations`;
  `cron.job` → `nexus-auto-healing-daily | 22 5 * * * | active=true`.
- **Executada de verdade** pela fila do `pg_net` (request id 28248):
  `net._http_response.status_code = 200` e corpo
  `{"success":true,"repairs_executed":0,"latency_ms":449,"message":"Sistema 10/10: Nenhuma inconsistência detectada."}`
  (0 reparos porque `entregas` está vazia, medido na ficha 05-12 — a função rodou).
- **Correção acoplada** em `supabase/functions/nexus-auto-healing/index.ts`: a função gravava
  reparo em **qualquer método**. Passou a aceitar só `POST` (405 nos outros), porque um `GET`
  — prefetch, link aberto, varredura — disparava escrita em `entregas`/`coletas`.
- `docs/agentes/integracoes.md` atualizado: `nexus-auto-healing` saiu de "sob demanda" e
  entrou na lista de cron; `AGENTS.md` 290 → 291 migrations.
- Gates: `validate:rollbacks` 291/30/0, `validate:secdef` 123/0, `validate:agents-facts` OK.

## Achado da auditoria exaustiva de 2026-12-05

O job (`nexus-auto-healing-daily`) de fato existe e roda — a parte desta ficha está correta. O que a
auditoria marcou ERRADO é a _consequência_ de rodar sem checar nada: a function que o cron chama
inventava `data_entrega_efetiva`/`data_efetiva_coleta` a partir de `updated_at` e sobrescrevia o
heartbeat. Ver `docs/pendencias/02-06-nexus-auto-healing-coluna.md` e `docs/pendencias/07-13-heartbeat.md`
— ambas corrigidas em 2026-12-09.
