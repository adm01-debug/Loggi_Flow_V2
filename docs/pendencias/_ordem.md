# Ordem de execução — backlog pendencias Loggi Flow V2

Fonte: docs/audit/2026-11-20_funcionalidades_nao_implementadas.md (PR #206).
Estado do main auditado: 08d5a138 (após merges #206-#210, 2026-11-20).
Backlog completo (164 itens) consolidado na PR #225 (Fase 1 do GOAL).

## Reconciliação 2026-11-29

Os 116 itens que ainda estavam `inventariado` nesta data foram conferidos de novo contra o
main atual (verificador + cético independente, por item), com evidência arquivo:linha em cada
ficha de `docs/pendencias/*.md`. Resultado: **55 ABERTO · 45 PARCIAL · 15 RESOLVIDO · 1 DEPENDE_DONO**.
Detalhe completo e cruzamento com os 5 planos especulativos novos e o plano de QA de 300 etapas:
`docs/audit/2026-11-29_reconciliacao_auditoria.md`.

## Execução 2026-12-02 (sessão de nuvem, PR #584)

**63 fichas** executadas nesta rodada. Contagem antes → depois:

| Estado                                                     | Antes | Depois do 1º lote | **Depois da PR #584 mergeada** |
| ---------------------------------------------------------- | ----- | ----------------- | ------------------------------ |
| ABERTO                                                     | 55    | 0                 | **0**                          |
| PARCIAL                                                    | 48    | 51                | **32**                         |
| RESOLVIDO                                                  | 18    | 66                | **98**                         |
| PRONTO PARA APLICAR (migration escrita, aplicar é do dono) | 0     | 4                 | **4**                          |
| CONCLUÍDO / DEPENDE_DONO / PR (de rodadas anteriores)      | 31    | 31                | **30**                         |

Contagem da coluna da direita medida em 2026-12-02 depois do merge, pelo **último** `- **Status**:` de
cada ficha (as fichas têm histórico: o primeiro Status é o antigo):

```bash
for f in docs/pendencias/[0-9]*.md; do grep '^- \*\*Status' "$f" | tail -1; done | sort | uniq -c
```

**Nenhuma ficha segue ABERTO.** A última (`05-12-ingestao-entregas-coletas`) virou PARCIAL porque a
pergunta dela já estava respondida no próprio código: a fonte oficial **é o Bitrix24**, três SPAs com
os `entityTypeId` em `business_rules_config` — não existe integração de ERP em lugar nenhum do repo.
O trabalho parcial que estava lá (`sync_deals` lendo as 3 SPAs e **descartando** o resultado) foi
terminado até onde dá sem acesso: os ids agora são gravados em `bitrix_sync_logs`, tabela que a tela de
integração já lê. O que falta não é decisão, é **acesso**: os campos `ufCrm_*` da conta do dono, para
saber qual é endereço, peso, NF e prazo. Mapear por adivinhação inseriria dado errado em `entregas`.

### Como ler as 32 PARCIAL

Nenhuma delas está parada por falta de engenharia. Em cada ficha, a seção "Falta" diz qual das três
coisas trava, e são só três:

1. **DDL/escrita em produção** — migration escrita e esperando aplicação, ou mudança de cron/trigger.
2. **Custo ou contrato** — monitor de uptime, DSN do Sentry, chamada de IA extra, projeto paralelo
   para restore drill.
3. **Decisão de produto ou acesso que só o dono tem** — o que cada permissão protege, quais campos do
   Bitrix significam o quê, se passkey vira login, se os 7 componentes de CRUD entram no produto.

As 4 migrations escritas e **não aplicadas** (aplicar é escrita em produção):

| Arquivo                                           | O que destrava                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------- |
| `20261202120000_streak_por_auth_uid.sql`          | a sequência de dias passa a subir (hoje a tela mostra um número que nunca muda) |
| `20261202130000_tempo_medio_coleta_real.sql`      | tempo médio de coleta por transportadora deixa de ser `NULL` fixo               |
| `20261202140000_alerta_rollback_e_wal.sql`        | alerta de rollback (>100/h) e de WAL para os admins                             |
| `20261202150000_produtor_performance_metrics.sql` | `performance_metrics` deixa de ter 0 linhas; o painel de SLA passa a ter dado   |

Cada uma tem rollback em `supabase/rollbacks/` e é aplicada por
`aplicar-migration.yml` (`workflow_dispatch`, `confirmacao=APLICAR`).

Cada ficha traz a seção "Resolução (2026-12-02)" com o que foi medido e o que foi feito. Os achados que
não estavam em nenhuma ficha e apareceram no caminho:

| Achado novo                                                                                                                                | Onde                                          | Gravidade                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- | --------------------------------------------------- |
| **Push notification morta em produção**: o `sw.js` do workbox sobrescrevia o `public/sw.js` de push; o publicado tinha 0 handler de `push` | `vite.config.ts`, `public/push-sw.js`         | alta — funcionalidade anunciada e inoperante        |
| **Exclusão física em lote invisível ao gate**: `useBulkActions.bulkDelete` fazia `.from(table).delete()` com tabela em variável            | `src/hooks/common/useBulkActions.ts`          | alta — perda de dado                                |
| **2 edge functions de cron sem auth nenhuma**, fora da lista da ficha 07-06                                                                | `db-health-snapshot`, `db-regression-monitor` | alta — qualquer um com a anon key pública disparava |
| **`requireNumber` aceitava `null`/`""`/`true`/`[]` como número** (vira 0)                                                                  | `supabase/functions/_shared/validate.ts`      | média — `peso_kg: null` virava 0 kg                 |
| **`push-send` devolvia 500 em toda requisição** quando o rate limiter não alcançava o banco                                                | `supabase/functions/push-send/index.ts`       | média — nenhuma notificação sairia                  |
| **Gate Deno escondia 38 falhas** com `\|\| true`, 2 delas reais                                                                            | `.github/workflows/ci-nexus.yml`              | média — gate que não gateia                         |
| **Gate de RLS passava verde sem rodar** quando o Supabase estava inalcançável                                                              | `tests/security/*.spec.ts`                    | média — idem                                        |
| **`seed.sql` abortava**: inseria papéis que não existem no enum `app_role`                                                                 | `supabase/seed.sql`                           | baixa                                               |
| **Modal de atalhos anunciava 5 atalhos inexistentes**                                                                                      | `KeyboardShortcutsHelp.tsx`                   | baixa                                               |

O que **continua pendendo do dono**, por tipo (detalhe na ficha de cada um):

- **DDL/migration em produção**: 08-01 (streak), 09-03, 09-09, 10-04, 06-07, 09-04 (publicar 3 tabelas),
  07-13 (sonda real), 10-03 (coluna de `error_events`), 01-18 (purge).
- **Custo/contrato**: 01-21 (monitor de uptime), 10-02 (DSN do Sentry no Vercel), 06-08 (ligar o refresh
  de 30 min, 12x mais chamada de IA), 10-06 (restore drill), 11-04 (se quiser `size-limit`).
- **Produto/arquitetura**: 05-12 (fonte oficial dos pedidos), 06-01 item 2 (gatilhos no servidor),
  07-02 (passkeys), 07-03 (matriz de permissões), 07-05 (gestão de sessões), 07-20 (login social),
  01-03 (7 componentes CRUD), 01-19 (RPC `force_logout_all` + tela de chaves).

## Aplicação 2026-12-03 (produção)

As **11 migrations** que estavam escritas e não aplicadas foram aplicadas em produção pelo caminho da
Management API, verificadas no banco e registradas em `supabase_migrations.schema_migrations`
(284 versões). Nenhuma das 4 listadas acima segue pendente — mais 7 do mesmo lote:

| Versão                              | O que entrou                                                               | Ficha |
| ----------------------------------- | -------------------------------------------------------------------------- | ----- |
| `20261202120000`                    | `update_user_streak()` via `auth.uid()`                                    | 08-01 |
| `20261202130000`                    | `tempo_medio_coleta_horas` real em `get_carrier_performance_stats()`       | 09-09 |
| `20261202140000` + `20261203130000` | alerta de rollback/WAL (a `140000` sozinha falhava, ver abaixo)            | 10-04 |
| `20261202150000`                    | `rebuild_performance_metrics(date)` + cron semanal                         | 09-03 |
| `20261202160000`                    | cron `scheduled-reports-run-due` (10 min) e relatorios agendados           | 06-03 |
| `20261202170000`                    | `cleanup_old_rate_limit_logs()` + cron diário 03:40                        | 07-09 |
| `20261202180000` / `20261202190000` | índices únicos de `freight_integration_mappings`                           | 09-10 |
| `20261202190500`                    | versiona `mcp_exec`/`mcp_exec_many`                                        | 07-14 |
| `20261202200000`                    | `purchase_reward(uuid)` via `auth.uid()`                                   | 08-04 |
| `20261202210000`                    | remove job 55 (carimbo cego) e cria sonda real `health-probe` a cada 5 min | 07-13 |

Crons novos, todos executados de verdade no mesmo dia: 105 (`scheduled-reports`, HTTP 200
`vencidos:0`), 106 (expurgo — 24.625 linhas de `rate_limit_logs` liberadas; sobram 3.309),
107 (`system-heartbeat-probe-5m`, 3 serviços gravados em `system_heartbeat`), 108 (alerta
rollback/WAL), 109 (`performance-metrics-weekly`).

**Defeito encontrado e corrigido na 10-04** (PR #591): a função chamava RPCs com guarda
`has_role(auth.uid(),'admin')`, mas o cron roda sem JWT — `auth.uid()` NULL e `42501 forbidden`
antes de avaliar qualquer limite. A mesma migration também gravava colunas que não existem em
`nexus_tactical_logs` (`module`/`level`), sem cast no enum `notification_type`, e calculava
`rollbacks_per_hour` com `stats_reset` NULL, o que inflava a taxa para 7.614.900/h. Corrigido; a
função medida devolve 30,44 rollbacks/h. As **RPCs de tela não mudaram** (a guarda de admin
continua no caminho do cliente) — a suíte de RLS não é afetada.

Ficam como débito herdado, fora do escopo desta correção: `get_transaction_health()` e
`get_wal_health()` têm o mesmo defeito de `stats_reset` NULL, mas só afetam o número exibido na
tela `/admin/db-health`, nunca disparo de alerta.

## Fase A — Itens QUEBRADOS (seção 2) que alteram dado/mentem ao usuário

ENCERRADA. Feitos via #207/#208 (2.1-2.4), #211/#212 (2.5-2.10, 2.12, 2.14, 2.16), #215 (2.11, 2.13, 2.15). 02-05/02-06 atualizados como resolvidos com evidência.

## Fase B — Simulações exibidas como dado real (seção 3) — ENCERRADA (2026-11-21)

Revisão de regressão 2026-11-29 (reverificação contra o código atual de todos os itens já marcados
RESOLVIDO/CONCLUÍDO, 45 itens, verificador + cético independente): 41/45 confirmados intactos, 4 com
resíduo pequeno não coberto pelo PR original, **todos corrigidos na mesma rodada** — **03-03
systempulse-fixo** (card "Motor de IA" em `SystemPulse.tsx:58` virou `status: "indeterminado"`, sem fonte
real), **03-17 coletas-otif** (badges `+12%`/`-5%` em `Coletas.tsx` agora calculam a variação real
semana-a-semana), **03-23 uselogisticsintelligence** (botão "Iniciar Processamento" em
`IntelligentLogisticsWidget.tsx` agora navega para a tela real de ação, por tipo de recomendação) e
**03-29 qualitygate-estatico** (`public/quality-gate-report.json` regenerado). Detalhe e evidência em
cada ficha. Nenhuma regressão real encontrada nos outros 41.

Maior impacto ao usuário: a UI mostra como real algo que é simulado localmente.

1. ~~03-19 cotacao-api-simulada~~ — CONCLUÍDO via PR #226 (`e4392b7d`)
2. ~~03-20 dashboard-cotacoes-simula~~ — CONCLUÍDO via PR #226 (`e4392b7d`)
3. ~~03-13 cinematichud-telemetria-fixa (SAT_LOCK/HDOP/coords fixas)~~ — CONCLUÍDO via PR #228 (`84f200d7`)
4. ~~03-01 dora-metrics-literal / 03-02 postmortem-literal / 03-03 systempulse-fixo / 03-04 livestatusbar-ping / 03-05 logisticsmapwidget-kpis~~ — CONCLUÍDO via PR #229 (`b6710412`)
5. ~~03-06 missiondetail-timeline / 03-07 biometric-scan~~ — CONCLUÍDO via PR #231 (`24dbf919`); ~~03-08 alertspanel-latencia / 03-09 nexuscoverage-fixo~~ — CONCLUÍDO via PR #233 (`a1e670f7`); ~~03-10 negotiation-fixo / 03-11 pickupconference-ocr~~ — CONCLUÍDO via PR #235 (`e7cd1b44`)
6. ~~03-12 pickupdetails-custo / 03-14 label-qrcode~~ — CONCLUÍDO via PR #237 (`df04cb6c`)
7. ~~03-15 dashboard-executivo / 03-16 cotacaofrete-economia~~ — CONCLUÍDO via PR #239 (`73b5d8cc`); ~~03-17 coletas-otif / 03-18 inteligenciafrete-acoes~~ — CONCLUÍDO via PR #240 (`d15ef794`)
8. ~~03-21 rastreamento-realtime / 03-22 mapa-rotas~~ - CONCLU—IDO via PR #242
9. ~~03-23 intelligence-widget~~ - CONCLU—IDO via PR #243; ~~03-26 integracao-bitrix~~ via PR #245
10. ~~03-27 authhero-depoimentos~~ via PR #247; ~~03-29 quality-gate~~ via PR #249; ~~03-30 analytics-charts~~ via PR #250
11. ~~03-24 ai-assistant-clima / 03-25 predict-delays-clima~~ via PR #251; ~~03-19 cotacao-multicanal (select+pesos)~~ via PR #252
12. Docs reconciliados no audit 2026-11-20 e pendências individuais via PR #253
13. 03-28 painel-sla-metas (persistência em banco) - PR #248 ABERTA, Regra 8 (migration produção aguardando dono)

Regra: nenhuma destas pode inserir linha em tabela real com dados simulados. Alternativas: medir de verdade, marcar UX como "demo", ou persistir parametro/config quando fizer sentido.

## Fase C — Botões/telas sem efeito (seção 4)

04-05 botoes-sem-handler (~~CONCLUÍDO #256~~), 04-06 rotas-404 (~~CONCLUÍDO #255~~), 04-07 mapas-sem-markers (~~CONCLUÍDO #258~~), 04-08 deep-link (~~CONCLUÍDO #259~~), 04-09 estados-erro-ausentes (~~CONCLUÍDO #260~~), 04-01 configuracoes-frete-estatico (CONCLUÍDO #262 nas abas malha/integrações), 04-02 configuracoes-security (~~CONCLUÍDO #264~~), 04-03 profile-statico (~~CONCLUÍDO #266~~), 04-04 api-documentation (~~CONCLUÍDO #269~~). FASE C ENCERRADA, **exceto** 04-01: a aba "automacao" de `ConfiguracoesFrete.tsx` (switches `autoRetries`/`autoOcr`, linhas 106-107,1194-1213) continua só em `useState` local, sem gravação nem consumidor — reconciliação 2026-11-29, ficha `docs/pendencias/04-01-configuracoes-frete-estatico.md`.

## Fase D — Integrações parciais (seção 5)

05-01 a 05-14 (Bitrix24, Lalamove, Rodonaves, Melhor Envio, WhatsApp, push, e-mail, Mapbox, OpenWeather, external-db-bridge, carrier-webhook, ingestão, secrets, VITE_BITRIX24_WEBHOOK). Verificar o que existe e completar o fluxo real.

## Fase E — Automação (seção 6)

06-01 motor-regras · 06-02 webhooks-saida · 06-03 relatorios-agendados · 06-04 feature-flags · 06-05 alerta-regressao · 06-06 auto-cura · 06-07 preferencias-notificacao · 06-08 agendamento-cache · 06-09 contexto-ia.

## Fase F — Segurança (seção 7: MFA feito nº209, restante)

07-01 mfa-2fa (conferir efeito) · 07-02 passkeys · 07-03 matriz-permissoes · 07-05 gestao-sessoes · 07-06 functions-sem-auth · 07-07 hmac-opcional · 07-08 cors-prod · 07-09 rate-limiting · 07-10 timeout-circuit-breaker · 07-11 check-password-breach · 07-12 health-sem-auth · 07-13 heartbeat · 07-14 mcp-exec · 07-15 sec-definer · 07-16 user-ranks-anon · 07-17 validacao-payload · 07-18 env-versionado · 07-19 csp · 07-20 login-social.

## Fase G — Gamificação (seção 8)

08-01 streak · 08-02 conquistas-ranking · 08-04 loja-recompensas · 08-05 hook-duplicado · 08-06 componentes-gamificacao · 08-07 notificacao-conquista.

## Fase H — Banco (seção 9)

09-01 rpcs-sem-consumidor · 09-02 tabelas-sem-ref · 09-03 performance-metrics · 09-04 realtime-sem-publication · 09-05 maquina-estados · 09-06 soft-delete · 09-07 migrations-sem-rollback · 09-08 crons-duplicados · 09-09 carrier-performance · 09-10 freight-mappings · 09-11 zod-compartilhado · 09-12 query-keys · 09-13 seed · 09-14 dicionario-dados · 09-15 aplicacao-migration.

## Fase I — Observabilidade (seção 10)

10-01 slos · 10-02 sentry-webvitals · 10-03 error-events · 10-04 alerta-rollback · 10-05 runbooks-infra · 10-06 restore-drill · 10-07 staging · 10-08 functions-obs · 10-09 logging-estruturado · 10-10 densidade.

## Fase J — Qualidade/CI (seção 11)

11-01 testes-espelho · 11-02 teste-rls · 11-03 smoke-deno · 11-04 size-limit · 11-05 deps-circulares · 11-06 max-lines · 11-07 warning-budget · 11-08 e2e (specs preservados, workflow removido) · 11-09 codeowners · 11-10 config-morta · 11-11 functions-sem-teste · 11-12 magic-bytes.

## Fase K — Docs e contexto (seções 1, 12-16)

1.1-1.24 (AUSENTE — hooks/componentes/tabelas documentados e inexistentes; conferir antes de executar para separar doc-falsa de codigo-falta). 1.25-1.27 (achados novos do sweep de documentação 2026-11-29, fora da auditoria 2026-11-20: caminhos de import errados em HOOKS_COMPONENTS_API.md, ONBOARDING.md mandando usar bun em vez de npm, contagem de workflows errada em AUTOMACAO_LOCAL.md — as 4 correções mecânicas já foram aplicadas nos próprios docs, a ficha registra a evidência). 12-16 registrados em contexto (não geram backlog falso). 02-05/02-06 e _regras-de-negocio revisados.

---

## Merge em produção (2026-12-02)

A PR [#584](https://github.com/adm01-debug/Loggi_Flow_V2/pull/584) foi mergeada na `main` como o commit
squash **`c7fd21f0`** (47 commits, 366 arquivos). Deploy confirmado:

| O quê               | Prova                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| Vercel produção     | deployment `8225286520`, estado `success`, em `c7fd21f0` (2026-12-02 12:01 UTC)                              |
| Edge functions (43) | workflow `Deploy Edge Functions` → `success` em `c7fd21f0`                                                   |
| CI na `main`        | `CI Quality Gate Nexus`, `Scripts Tests`, `Security Scan`, `Automação local`, `types-sync` → todos `success` |

**Comportamento verificado em produção, não só CI**: chamei `check-password-breach` pelo MCP do Supabase
(prefixo inválido → 400; prefixo `5BAA6` → 200 com a lista real da HIBP) e depois conferi
`public.rate_limit_logs`: há linhas novas com `endpoint = 'check-password-breach'` — endpoint que **não
tinha limite nenhum** antes deste merge. Ou seja, o código novo está rodando, não só deployado.

### Branches e PRs fechadas com prova byte a byte

As **13 PRs de auditoria** (#558, #559, #562, #565, #567, #568, #569, #570, #571, #572, #574, #576, #577)
foram fechadas **depois** de provar que o conteúdo está na `main`: para cada uma, o SHA-1 do blob do
arquivo na PR é igual ao da `main`. Cada PR recebeu um comentário com o hash e o comando para repetir a
conferência. Duas precisaram de nome novo porque o nome original já era de um arquivo **diferente** na
`main` (sobrescrever teria apagado trabalho alheio):

| PR   | Nome na PR                                       | Nome na `main`                 |
| ---- | ------------------------------------------------ | ------------------------------ |
| #558 | `docs/audit/2026-11-29_auditoria_rte_181_190.md` | `..._rte_181_190_detalhado.md` |
| #577 | `docs/audit/2026-11-29_auditoria_ux_091-100.md`  | `..._ux_091-100_revisao2.md`   |

Duas branches **sem PR nenhuma** também foram conferidas e apagadas, com o mesmo critério (blob idêntico
na `main`): `claude/docs-auditoria-brp-051-060-261129-1347` e `claude/docs-auditoria-qa-241-250-261129-1700`.
Elas eram trabalho de agente que ninguém tinha proposto — se a varredura fosse só pelas PRs, teriam
sumido com a limpeza.

A branch da sessão foi conferida com `git diff --name-only origin/main origin/claude_juca07/...`: **saída
vazia**, isto é, o conteúdo da branch e da `main` é idêntico arquivo por arquivo depois do squash.

### As 14 PRs do dependabot: por que não mergeiam

Medido com `git merge-base origin/main origin/dependabot/...`: **não há merge base**. As branches do
dependabot foram criadas sobre outra história do repositório (antes do cutover), e o diff de cada uma
contra a `main` de hoje tem ~540 arquivos e ~58 mil linhas. Mergear qualquer uma delas **desfaria** o
código atual. Não é conflito de arquivo: é história sem ancestral comum.

Consequência prática: nenhuma delas pode ser mergeada, e fechar não resolve (o dependabot reabre). O
caminho é reaplicar o bump à mão na `main` — quando a versão nova entra no `package.json`, o dependabot
fecha a própria PR. Os 5 bumps seguros (patch/minor) são `@tanstack/react-query` 5.108.0→5.108.2,
`@tanstack/react-virtual` 3.14.26→3.14.27, `react-resizable-panels` 4.24.0→4.24.1, `autoprefixer`
10.6.2→10.7.0 e `recharts` 3.10.1→3.11.0. Os outros 6 são **major** (`sonner` 1→2, `tailwind-merge` 2→3,
`lucide-react` 0.462→1.77, `framer-motion` 13→14, `react-i18next` 17→18, `@sentry/react` 10→11) e exigem
migração de código — decisão do dono, pelo risco e pelo tempo. Os 3 restantes bumpam actions de CI
(`codeql-action`, `dependency-review-action`), que é mexer em workflow.
