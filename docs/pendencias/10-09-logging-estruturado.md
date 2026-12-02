# 10.9 — Logging estruturado em 100% das functions

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**: ADR 0002/0005.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (execução 2026-12-02) — os 3 catch logam; 2 pararam de vazar a mensagem
- **Evidência (2026-11-29)**: Confirmado: get-mapbox-token não existe mais em supabase/functions/ (removida, commit 2968937 #516; docs/agentes/integracoes.md:52 registra a remoção). Das 9 functions do item original, 6 importam `_shared/logger.ts`: db-health-weekly-report/index.ts:4, execute-protocol/index.ts:4, get-weather-data/index.ts:4, lgpd-erase-user/index.ts:5, resend-email/index.ts:5 (as 2 restantes das 9 originais já eram get-mapbox-token, removida). As 3 que permanecem SEM logger foram confirmadas por leitura direta do catch: db-health-snapshot/index.ts:47 `catch (err) { const msg = err instanceof Error ? err.message : String(err); return ... }` sem log; db-regression-monitor/index.ts:83 mesmo padrão, sem log; health/index.ts:69 `catch (err) { return new Response(JSON.stringify({status:'critical_failure', ...}))}` sem log e sem import de logger. `grep -n '_shared/logger' supabase/functions/{db-health-snapshot,db-regression-monitor,health}/index.ts` não retorna nada. git log confirma os PRs: #371 (lgpd-erase-user), #372 (execute-protocol), #376 (resend-email), #377 (db-health-weekly-report). docs/qa/05-PROGRESSO.md:1989-1990 e :2024-2026 confirmam que execute-protocol e lgpd-erase-user ainda não logam os caminhos de sucesso, só os de erro — 'ausencia de log estruturado nos caminhos de sucesso (auditoria 10.9)' registrada como fora de escopo nas etapas 166/167.
- **Falta (2026-11-29)**: Ligar _shared/logger.ts no catch de supabase/functions/db-health-snapshot/index.ts:47, supabase/functions/db-regression-monitor/index.ts:83 e supabase/functions/health/index.ts:69 (sem devolver err.message ao chamador). Secundariamente, acrescentar log nos caminhos de sucesso de execute-protocol e lgpd-erase-user, hoje só logados no erro. Publicar depois pelo deploy-functions.yml.

## Execução (2026-12-02) — RESOLVIDO

`_shared/logger.ts` ligado nos três `catch` citados, e dois deles deixaram de
devolver a mensagem crua do erro ao chamador:

| Arquivo                          | Antes                                             | Agora                          |
| -------------------------------- | ------------------------------------------------- | ------------------------------ |
| `db-health-snapshot/index.ts`    | `catch` sem log, corpo `{ ok:false, error: msg }` | `log.error` + `INTERNAL_ERROR` |
| `db-regression-monitor/index.ts` | idem                                              | `log.error` + `INTERNAL_ERROR` |
| `health/index.ts`                | `critical_failure` sem registro de causa          | `log.error` com a causa        |

No mesmo passo, `webhook-status/index.ts` parou de devolver `error.message` no
500 (mesmo defeito, encontrado ao ler o arquivo).

**Verificado**: `deno check` 0 erro nos 4 arquivos; `deno test ... supabase/functions/`
→ 107 passed | 0 failed; `npm run validate:no-console` OK (128 arquivos).

**Nota**: os caminhos de sucesso de `execute-protocol` e `lgpd-erase-user`
(item secundário) seguem sem log — não foram tocados.
