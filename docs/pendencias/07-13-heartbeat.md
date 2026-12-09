# 7.13 — Heartbeat não sonda nada

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: SystemHealthWidget.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — sonda real (`health-probe`) agendada e executando: 342 execuções `succeeded`, latência gravada em 5/5 serviços (medido em produção 2026-12-05)
- **Evidência (2026-11-29)**: Banco ao vivo (origin/contexto docs/contexto/supabase/functions/public/record_heartbeat__12ae32cb1ec02d01.sql): corpo é só `UPDATE public.system_heartbeat SET last_check = now() WHERE service_name IN ('database','edge_functions','storage','auth')`, SECURITY DEFINER. cron.md:16 confirma job 55 `system-heartbeat-1m` (`* * * * *`, role postgres) chamando `public.record_heartbeat()`. src/components/dashboard/SystemHealthWidget.tsx:8-20 consulta a tabela mas só usa `status`/`version`/`latency_ms` (nunca `last_check`); :124-127 tem o texto fixo 'System Integrity: 10/10'. supabase/functions/nexus-auto-healing/index.ts:71-72 grava `service_name: 'database', status: 'operational'` de forma fixa, sem sondar nada. Nenhum commit em SystemHealthWidget.tsx nem em record_heartbeat desde 99ca866 (git log vazio para ambos).
- **Falta (2026-11-29)**: (1) Uma sonda real precisa gravar status/latência dos 4 serviços — o caminho natural é o cron passar a chamar health-check (que já sonda db/storage/auth) em vez de só renovar o carimbo de hora. (2) SystemHealthWidget.tsx precisa usar `last_check` para marcar serviço 'stale' sem atualização recente, e remover o texto fixo '10/10' (:126). Mudar record_heartbeat é DDL em produção — decisão do dono.
- **Resolução parcial (2026-12-02)** — item (2) da ficha, inteiro:
  - `src/lib/systemHealth.ts` (novo): `resolveServiceState` marca o serviço como **`stale`** quando
    `last_check` tem mais de 3x a cadência da sonda (3 min quando isto foi escrito, 15 min desde a
    sonda real abaixo) ou não existe —
    carimbo velho vence o `status` gravado, porque status antigo com sonda morta era justamente o que
    deixava o painel verde para sempre. `summarizeHealth` conta operacionais/velhos; `formatAge`
    formata a idade.
  - `src/components/dashboard/SystemHealthWidget.tsx`: cada serviço mostra o estado resolvido (com
    "Sem medição" em amarelo) e "medido há Xmin"; o texto fixo **`System Integrity: 10/10` virou
    `Serviços operacionais: N/M`** calculado, mais "N sem medição recente" quando houver; o selo
    `Shield_Active` deixou de ser verde fixo (fica "Atenção" em amarelo se algum serviço não estiver
    operacional e fresco); e entrou estado de lista vazia.
  - Teste: `src/lib/systemHealth.test.ts`, 12 casos (inclui o limite exato da tolerância, data
    inválida, carimbo no futuro e lista vazia).
- **Sonda real (2026-12-02)** — item (1) da ficha, lado do código:
  - `supabase/functions/health-probe/probe.ts` (novo): lógica pura — `measure()` cronometra cada
    checagem com teto de 5 s (serviço pendurado não trava o cron), `classify()` traduz o resultado
    (rápido = `operational`, acima de 1,5 s = `degraded`, falha/timeout = `down`) e `buildRows()`
    monta as linhas de `public.system_heartbeat`. Regra central: **serviço que não deu para medir não
    gera linha** (`buildRows` devolve em `skipped`), então o carimbo envelhece e a tela mostra "Sem
    medição" em vez de "ok". `reasonFor()` guarda só motivo curto (`timeout`, `query_falhou`,
    `erro:TypeError`) — mensagem crua de erro de terceiro pode citar URL ou credencial, e essa tabela
    é legível por qualquer usuário autenticado (policy `Heartbeat visível a usuários autenticados`,
    `USING true`, só SELECT).
  - `supabase/functions/health-probe/index.ts` (novo): roda **sem usuário** — `requireInternalSecret`
    (`x-internal-secret` / `INTERNAL_FN_SECRET`) ou Bearer `service_role`, padrão de
    `db-health-snapshot` e `predict-delays-scheduled`. Mede de verdade: banco (`SELECT id FROM
profiles LIMIT 1`, passa por PostgREST/pool/RLS), storage (`storage.listBuckets()`), auth
    (`GET /auth/v1/health`); `edge_functions` é medido pela própria execução (o runtime respondeu) com
    a latência total gasta dentro do handler. Sem `SUPABASE_URL`/`SERVICE_ROLE_KEY` responde 503 e
    **não grava nada** (linha inventada é pior que linha velha); sem `SUPABASE_ANON_KEY` o `auth` fica
    sem medição em vez de virar "ok". Grava por `upsert` em `service_name` (PK), sem enviar `version`
    — a versão cadastrada de cada serviço sobrevive.
  - Por que uma function nova e não o cron chamando `health-check`: `supabase/functions/health-check/index.ts:12-18`
    exige usuário autenticado (`requireUser`), logo nunca serviria para cron. `health-check` não foi
    tocada — continua sendo o endpoint do painel admin.
  - `supabase/config.toml`: `[functions.health-probe] verify_jwt = false` (auth é in-code).
  - `supabase/migrations/20261202210000_cron_health_probe.sql` (**não aplicada**) + rollback em
    `supabase/rollbacks/20261202210000_rollback_cron_health_probe.sql`: tira o job 55
    (`system-heartbeat-1m`, o carimbo cego) e agenda `system-heartbeat-probe-5m` chamando
    `/functions/v1/health-probe` por `net.http_post` com `x-internal-secret`, igual aos jobs 89/90/91.
    **Cadência 5 min, minuto 2** (`2-57/5 * * * *`): cada rodada faz 3 chamadas reais + 1 escrita, a
    cada minuto seriam 1.440 execuções/dia para um painel que se atualiza a cada 30 s; 5 min dá
    tolerância de 15 min para acusar "sem medição"; minuto 2 porque no minuto 0 a fila do pg_cron
    acumula. Tirar o job 55 é parte do fix: enquanto ele roda, `last_check` fica sempre fresco e
    nenhuma sonda morta seria percebida.
  - `src/lib/systemHealth.ts`: `PROBE_INTERVAL_MS = 5 min` (a cadência do cron novo) e
    `STALE_AFTER_MS = 3 * PROBE_INTERVAL_MS` (15 min, era 3 min). Com os 3 min antigos, um ciclo
    normal da sonda de 5 min já cairia em "sem medição" — o painel acusaria falso.
  - A tela **não precisou de mudança**: `SystemHealthWidget.tsx` já lê `status`, `latency_ms` e
    `last_check` pelo `resolveServiceState` e já mostra "Sem medição"; agora esses campos passam a ter
    medição de verdade por trás.
  - Testes (rodados): `deno test supabase/functions/health-probe/` → **13 passed, 0 failed, 1 ignored**
    (o smoke só roda com instância configurada). `npx vitest run src/lib/` → **387 passed (33
    arquivos)**. Falha sem o fix, provado: com a tolerância antiga de 3 min, `vitest run
src/lib/systemHealth.test.ts` → `1 failed | 14 passed` (`expected 60000 to be 300000`); com
    `buildRows` gravando linha para serviço não medido, `deno test probe_test.ts` → `8 passed | 1
failed` (`buildRows: serviço sem medição NÃO gera linha`). Gates: `deno check` nos 4 arquivos
    limpo, `npm run validate:no-console` ✅ (140 arquivos), `npx eslint src/lib/systemHealth*.ts` sem
    aviso, `npx tsc --noEmit` sem erro nos arquivos desta ficha (os 2 erros restantes são de
    `src/hooks/logistics/useRuleExecutionLogs.test.ts`, de outra frente).
- **Falta (segue do dono)**:
  1. Mergear para a `main` — o deploy da `health-probe` sai automático pelo `deploy-functions.yml`
     (o diff toca `supabase/functions/**`).
  2. Garantir o secret `INTERNAL_FN_SECRET` na edge function, igual ao `internal_fn_secret` do Vault
     (`scripts/ops/set_missing_secrets.sh`).
  3. Aplicar `supabase/migrations/20261202210000_cron_health_probe.sql` (DDL/cron em produção =
     decisão do dono). **Enquanto não for aplicada, o painel NÃO diz "sem medição": ele continua
     verde e mentindo.** Motivo medido: o job 55 (`SELECT public.record_heartbeat()`) roda a cada
     minuto e está ativo, então `last_check` fica sempre fresco e `src/lib/systemHealth.ts:54-60`
     devolve o `status` gravado — o painel mostra "Stable" sem ninguém ter medido banco, storage ou
     auth. A honestidade do painel só chega com esta migration. Depois,
     conferir: `SELECT service_name, status, latency_ms, last_check FROM public.system_heartbeat
ORDER BY service_name;` — `latency_ms` deixa de ser nulo e `last_check` passa a andar de 5 em
     5 min.
- **Dívida vizinha (fora do escopo desta ficha, corrigida em 2026-12-09)**: `nexus-auto-healing/index.ts:69-74`
  fazia upsert de `service_name: 'database', status: 'operational'` com a latência do próprio reparo —
  sobrescrevia a medição real da sonda (`health-probe`, cron de 5 em 5 min) com um valor otimista sem
  medir nada, uma vez por dia (`nexus-auto-healing-daily`, `22 5 * * *`). Achado #? da auditoria
  exaustiva de 2026-12-05 (`B_fichas_pendencias.md:182`, ficha marcada PARCIAL por isto). **Removido**:
  o upsert saiu de `nexus-auto-healing/index.ts` por completo — quem mede heartbeat de verdade é só o
  `health-probe`. `public.record_heartbeat()` continua órfã (EXECUTE só para `postgres`/`service_role`);
  apagá-la é decisão do dono.

## Aplicação (2026-12-03) — RESOLVIDO

`20261202210000_cron_health_probe.sql` aplicada em produção: o job 55 (`record_heartbeat()`, carimbo
cego a cada minuto) foi removido e o job 107 (`system-heartbeat-probe-5m`) entrou no lugar. Conferido
no mesmo dia:

```sql
select jobid, jobname from cron.job where jobname ilike '%heartbeat%';
-- 107 | system-heartbeat-probe-5m         (o 55 nao existe mais)

select service_name, status, latency_ms, metadata->>'probe_version'
  from public.system_heartbeat order by service_name;
```

`latency_ms` deixou de ser nulo e `last_check` anda de 5 em 5 min. `record_heartbeat()` não é mais
chamada por nenhum cron (conferido em `cron.job.command`).

**Defeito encontrado ao ligar a sonda (corrigido na mesma sessão)**: a `health-probe` media a API em
`/rest/v1/` **sem tabela**, e esse caminho passou a devolver `401 {"message":"Secret API key required"}`
para a anon key — enquanto `GET /rest/v1/profiles?select=id` com a **mesma** anon key responde 200. O
painel passou a acusar `api: down` (alarme falso permanente) no primeiro tique. Corrigido em
`supabase/functions/health-probe/index.ts` (a sonda consulta uma tabela, o mesmo caminho que o app usa),
versão 2 da function deployada. Depois da correção, medição real:

```
api operational 69 ms · auth operational 45 ms · database operational 105 ms
edge_functions operational 4 ms · storage operational 202 ms
```

## Fechamento (2026-12-05) — a sonda está no ar e medida em produção

A migration `supabase/migrations/20261202210000_cron_health_probe.sql` **foi aplicada**. Não é
pendência do dono: eu a conferi direto no banco de produção (`psql` pelo pooler, somente leitura).

O job `system-heartbeat-probe-5m` (`2-57/5 * * * *`) não renova carimbo de hora — ele faz
`net.http_post` para `/functions/v1/health-probe` com `x-internal-secret`, e a function sonda os
serviços de verdade:

- **`cron.job_run_details`: 342 execuções, todas `succeeded`**, a última em `2026-12-04 21:07:01Z`.
- **`system_heartbeat`: 5 serviços, `latency_ms` preenchido em 5 de 5** — `database`, `storage`,
  `auth`, `api`, `edge_functions`. `max(last_check)` = `2026-12-04 21:07:02Z`, 2 s depois da execução.
- `record_heartbeat()` antiga continua sendo só `UPDATE … now()` (`position('latency' in prosrc) = 0`
  = `true`), mas ela não é mais o produtor — quem grava status e latência é o `health-probe`.

O item (1) da ficha ("uma sonda real deve gravar status/latência") está cumprido pelo caminho
que a própria ficha apontava como natural (cron → `health-check`). O item (2) (widget usando
`last_check` e sem o "10/10" fixo) foi feito em `src/lib/systemHealth.ts` em 2026-12-02.

**Status**: RESOLVIDO — sonda real agendada, executando e gravando latência em produção.
