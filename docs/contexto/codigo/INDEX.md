# Contexto do projeto para agentes de IA

GERADO AUTOMATICAMENTE por scripts/ai-context/gerar.mjs — não editar à mão; será sobrescrito.
Publicado pelo workflow .github/workflows/contexto-ia.yml em docs/contexto/codigo/ da branch `contexto`. Leia: git fetch origin contexto && git show origin/contexto:docs/contexto/00-INDEX.md Gere local com `node scripts/ai-context/gerar.mjs`. Commit-base: `15064b3d39225ec9687bdfab94fab6463caedac2` (2026-12-29T03:28:02-03:00).

## Como usar (leia antes de planejar ou executar qualquer tarefa)
1. **Tela/rota/menu** → `rotas.json` (url/vista/menu → arquivo → hooks → tabelas → edges; `rotas_http_backend` para APIs) e `modulos.json` (módulo inteiro + dependências entre módulos).
2. **Hook/serviço/lógica** → `hooks.json`, `logica.json` (quem usa, o que toca, se tem teste).
3. **Edge function / serverless** → `edge-functions.json` (verify_jwt, tabelas, env, quem chama, órfãs).
4. **Banco** → `banco.json` (colunas, RLS, policies, índices, FKs, triggers, cron jobs, buckets, drift migration×types, uso no código) — visão do código; para o banco vivo use o MCP.
5. **Antes de criar arquivo** → `convencoes.json` (onde ficam as coisas, nomenclatura, alias), `componentes.json` (nomes duplicados, órfãos), `grafo.json` (hubs, ciclos de import) e `grafo-graphify.json` (grafo por AST: comunidades, símbolos mais chamados, comunidade de cada arquivo).
6. **CI/scripts/deploy/env/integrações/permissões/flags** → `ferramentas.json` e `scripts.json`.
7. **Antes de abrir PR** → `testes.json` (o que tem e não tem teste, onde os testes ficam), `baseline.json` (alertas, TODOs, hotspots, últimos commits).
Os JSONs são grandes: filtre com `grep`/`jq` pelo caminho/arquivo/tabela da sua tarefa; não carregue tudo.

## Stack
- linguagens: TypeScript (2161), SQL (1075), Markdown (632), JavaScript (117), JSON (50), YAML (26), Shell (10), Python (8)
- linguagem_principal: TypeScript
- framework: React
- backend_http: n/d
- bundler: Vite
- roteador: react-router
- banco: Supabase
- testes: vitest, playwright
- ui: tailwind, radix/shadcn
- estado: react-query
- gerenciador_pacotes: npm
- node: n/d
- python: n/d
- deploy: vercel
- monorepo: n/d
- pastas_fonte: src

## Números
| item | qtd |
|---|---|
| arquivos_total | 4106 |
| arquivos_codigo | 2285 |
| linhas_codigo | 389455 |
| rotas | 1 |
| rotas_http_backend | 0 |
| vistas_por_id | 0 |
| itens_menu | 82 |
| modulos | 94 |
| componentes | 482 |
| hooks | 247 |
| edge_functions | 56 |
| tabelas | 177 |
| migrations | 393 |
| cron_jobs | 42 |
| testes | 1006 |
| workflows | 20 |
| scripts | 90 |
| docs_md | 632 |

## Onde ficam as coisas
- telas: src/pages (1)
- componentes: src/components (330), src/pages (94), src/features (48)
- hooks: src/hooks (193), src/features (46), src/components (8)
- servicos_logica: src/lib (142), src/services (6), src/utils (4)
- testes: co-localizado (*.test) (734), tests/ (172), outro (66)
- edge_functions: supabase/functions
- migrations: supabase/migrations
- scripts: scripts/ci (22), scripts/db-audit (15), scripts/audit (5)
- docs: docs (45), (raiz) (9), .github (1)
- nomenclatura: {"componentes":"PascalCase (91%)","hooks":"use + PascalCase","servicos":"camelCase (99%)","edge_functions":"kebab-case (98%)","tabelas":"snake_case (90%)"}
- instruções para agentes no repo: AGENTS.md, CLAUDE.md

## Módulos (menu → domínio)
| módulo | itens de menu | telas/rotas | arquivos | hooks locais | edges | tabelas |
|---|---|---|---|---|---|---|
| components/admin | 0 | 0 | 8 | 20 | 0 | 4 |
| components/alertas | 0 | 0 | 6 | 6 | 0 | 8 |
| components/coletas | 0 | 0 | 10 | 33 | 0 | 17 |
| components/common | 0 | 0 | 50 | 294 | 17 | 104 |
| components/dashboard | 0 | 0 | 20 | 34 | 0 | 23 |
| components/freight | 0 | 0 | 26 | 41 | 0 | 22 |
| components/integrations | 0 | 0 | 6 | 19 | 0 | 11 |
| components/layout | 0 | 0 | 10 | 46 | 1 | 21 |
| components/logistics | 0 | 0 | 6 | 25 | 0 | 11 |
| components/map | 0 | 0 | 9 | 7 | 0 | 2 |
| components/melhorenvio | 0 | 0 | 23 | 31 | 0 | 8 |
| components/notifications | 0 | 0 | 9 | 9 | 0 | 10 |
| components/predictions | 0 | 0 | 15 | 30 | 0 | 14 |
| components/rewards | 0 | 0 | 5 | 7 | 0 | 6 |
| components/rodonaves | 0 | 0 | 31 | 31 | 0 | 16 |
| components/security | 0 | 0 | 33 | 35 | 0 | 18 |
| components/shipping | 0 | 0 | 7 | 25 | 0 | 8 |
| components/transportadoras | 0 | 0 | 8 | 5 | 0 | 6 |
| components/ui | 0 | 0 | 33 | 0 | 0 | 0 |
| features/db-observability | 0 | 0 | 88 | 62 | 0 | 8 |
| features/preferences | 0 | 0 | 5 | 3 | 0 | 5 |
| features/telemetria | 0 | 0 | 12 | 17 | 0 | 6 |
| hooks/analytics | 0 | 0 | 15 | 17 | 0 | 15 |
| hooks/auth | 0 | 0 | 14 | 18 | 0 | 9 |
| hooks/common | 0 | 0 | 40 | 39 | 0 | 12 |
| hooks/data | 0 | 0 | 12 | 10 | 0 | 5 |
| hooks/gamification | 0 | 0 | 5 | 10 | 0 | 8 |
| hooks/integrations | 0 | 0 | 9 | 8 | 0 | 11 |
| hooks/logistics | 0 | 0 | 68 | 72 | 0 | 47 |
| hooks/notifications | 0 | 0 | 8 | 12 | 0 | 8 |
| hooks/security | 0 | 0 | 10 | 21 | 0 | 14 |
| hooks/ui | 0 | 0 | 9 | 22 | 0 | 10 |
| lib | 0 | 0 | 88 | 281 | 17 | 103 |
| lib/predictions | 0 | 0 | 7 | 0 | 0 | 0 |
| lib/rodonaves | 0 | 0 | 37 | 8 | 0 | 9 |
| pages | 0 | 1 | 75 | 223 | 17 | 99 |
| pages/admin | 0 | 0 | 7 | 83 | 0 | 10 |
| pages/auth | 0 | 0 | 5 | 3 | 0 | 1 |
| pages/cotacao-multicanal | 0 | 0 | 6 | 31 | 0 | 17 |

## Rotas (url → arquivo)
- `/*` [tela] → src/pages/NotFound.tsx

## Rotas HTTP de backend
- (nenhum)

## Vistas por id (menu/ViewRouter → arquivo)
- (nenhum)

## Edge functions
- `accuracy-meta-monitor` — tabelas: notifications, prediction_accuracy_settings; chamada por 0 arquivo(s) do front, por SQL/cron
- `accuracy-weekly-digest` — tabelas: notifications, prediction_accuracy_settings; chamada por 0 arquivo(s) do front, por SQL/cron
- `ai-logistics-assistant` — tabelas: entregas, feature_flags, ocorrencias, transportadoras; chamada por 2 arquivo(s) do front
- `braspress-sync` (verify_jwt=false) — tabelas: envios_transportadora, eventos_rastreio, feature_flags, logistica_reversa, ocorrencias, transportadoras; chamada por 0 arquivo(s) do front, por SQL/cron
- `carrier-gateway` — tabelas: feature_flags, transportadoras; chamada por 0 arquivo(s) do front
- `carrier-webhook-receiver` (verify_jwt=false) — tabelas: automation_audit_logs, entregas, freight_integration_mappings, ocorrencias, transportadoras, webhook_inbound_failures; chamada por 1 arquivo(s) do front
- `check-password-breach` — tabelas: -; chamada por 1 arquivo(s) do front
- `check-rate-limit` — tabelas: rate_limit_logs, security_events; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `db-health-snapshot` — tabelas: db_health_snapshots; chamada por 0 arquivo(s) do front, por SQL/cron
- `db-health-weekly-report` — tabelas: db_slo_daily, profiles, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `db-regression-monitor` — tabelas: feature_flags, nexus_tactical_logs, notifications, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `eventos-admin` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `eventos-despachante` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `eventos-inbox` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `evolution-whatsapp` (verify_jwt=false) — tabelas: audit_logs; chamada por 0 arquivo(s) do front
- `execute-protocol` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `external-db-bridge` — tabelas: query_telemetry; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `freight-quote-for-gifts` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `freight-webhook-dispatch` — tabelas: freight_webhooks; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `frete-final-apurar` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `geocode-address` — tabelas: -; chamada por 1 arquivo(s) do front
- `gerenciar-usuarios` — tabelas: audit_logs, user_roles; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `get-client-ip` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `get-weather-data` — tabelas: -; chamada por 1 arquivo(s) do front
- `health` (verify_jwt=false) — tabelas: profiles; chamada por 0 arquivo(s) do front, por SQL/cron
- `health-check` (verify_jwt=false) — tabelas: profiles; chamada por 0 arquivo(s) do front
- `health-probe` (verify_jwt=false) — tabelas: profiles, system_heartbeat; chamada por 0 arquivo(s) do front, por SQL/cron
- `ingest-biosync` — tabelas: bio_sync_alert_rules, bio_sync_telemetry, nexus_tactical_logs; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `lalamove-api` — tabelas: -; chamada por 1 arquivo(s) do front
- `lalamove-tracking` — tabelas: feature_flags; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `lalamove-webhook` (verify_jwt=false) — tabelas: coletas, rastreamento_alertas, rastreamento_historico, webhook_events_processed; chamada por 0 arquivo(s) do front
- `lgpd-erase-user` — tabelas: audit_logs, profiles, user_roles; chamada por 1 arquivo(s) do front
- `log-login-attempt` — tabelas: login_attempts; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `log-security-event` (verify_jwt=false) — tabelas: security_events; chamada por 0 arquivo(s) do front
- `melhor-envio-api` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `new-device-alert` — tabelas: security_events; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `nexus-auto-healing` — tabelas: audit_logs, coletas, entregas, system_integrity_logs; chamada por 0 arquivo(s) do front, por SQL/cron
- `nexus-webhook-receiver` (verify_jwt=false) — tabelas: cotacoes_multicanal, freight_integration_mappings, idempotency_keys, transportadoras, webhook_inbound_failures; chamada por 1 arquivo(s) do front
- `normalize-freight-response` — tabelas: cotacoes_multicanal, prediction_accuracy_settings, transportadoras, user_notification_preferences; chamada por 1 arquivo(s) do front
- `notify-client-status` (verify_jwt=false) — tabelas: audit_logs, entregas, envios_transportadora, eventos_rastreio, feature_flags, notificacoes_envio; chamada por 0 arquivo(s) do front, por SQL/cron
- `ocr-receipt-processor` — tabelas: delivery_receipt_audit; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `predict-delays` — tabelas: ai_delay_predictions, coletas, delay_predictions_history, entregas, feature_flags, ocorrencias, prediction_accuracy_settings, user_notification_preferences; chamada por 1 arquivo(s) do front, por SQL/cron
- `predict-delays-scheduled` (verify_jwt=false) — tabelas: delay_predictions_history, feature_flags, notifications, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `push-send` — tabelas: push_subscriptions; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `resend-email` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `rodonaves-api` — tabelas: clientes, codigos_rastreio, coletas, delivery_receipt_audit, entregas, envios_transportadora, eventos_rastreio, feature_flags, fretes_sem_pedido, logistica_reversa, malha_cep, notificacoes_envio, ocorrencias, rte_city_ids, rte_gateway_health, transportadoras, unidades_transportadora; chamada por 1 arquivo(s) do front, por SQL/cron
- `rodonaves-webhook` (verify_jwt=false) — tabelas: delivery_receipt_audit, entregas, ocorrencias, webhook_events_processed; chamada por 0 arquivo(s) do front
- `scheduled-reports` — tabelas: coletas, entregas, envios_transportadora, scheduled_reports; chamada por 0 arquivo(s) do front, por SQL/cron
- `secure-store` — tabelas: -; chamada por 1 arquivo(s) do front
- `send-cotacao-email` — tabelas: -; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `send-password-reset` — tabelas: password_reset_requests, user_roles; chamada por 1 arquivo(s) do front
- `smart-carrier-selection` — tabelas: carrier_rankings, entregas, freight_decisions, freight_selection_rules, tabelas_frete; chamada por 1 arquivo(s) do front
- `sync-risk-zones` (verify_jwt=false) — tabelas: entregas, feature_flags, risk_zones; chamada por 0 arquivo(s) do front, por SQL/cron
- `validate-login` — tabelas: geo_access_rules, geo_blocked_attempts, geo_blocking_rules, geo_blocking_settings, ip_access_rules, login_attempts; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `webhook-status` (verify_jwt=false) — tabelas: audit_logs, client_webhooks, webhook_deliveries; chamada por 1 arquivo(s) do front, por SQL/cron
- `whatsapp-notification` — tabelas: audit_logs, coletas, entregas, feature_flags, malha_cep, notificacoes_envio; chamada por 0 arquivo(s) do front

## Cron jobs (pg_cron / vercel)
- `accuracy-meta-monitor-daily` 15 8 * * * → edge accuracy-meta-monitor (20260901000000_cron_jobs_canonical.sql)
- `accuracy-weekly-digest-monday` 0 9 * * 1 → edge accuracy-weekly-digest (20260901000000_cron_jobs_canonical.sql)
- `auto-revert-ineffective-indexes-daily` 30 4 * * * (20260901000000_cron_jobs_canonical.sql)
- `check-health-score-regression-hourly` 15 * * * * (20260901000000_cron_jobs_canonical.sql)
- `cleanup-carrier-api-calls-daily` 55 3 * * * (20261211195500_carrier_api_calls.sql)
- `cleanup-contract-test-logs-daily` 45 3 * * * (20261126120000_retencao_logs_contrato_e_webhook.sql)
- `cleanup-cron-job-run-details` 30 2 * * * (20260901000000_cron_jobs_canonical.sql)
- `cleanup-health-snapshots-daily` 30 3 * * * (20260901000000_cron_jobs_canonical.sql)
- `cleanup-notifications-weekly` 0 4 * * 0 (20260901000000_cron_jobs_canonical.sql)
- `cleanup-old-delay-predictions` 0 3 * * * (20260901000000_cron_jobs_canonical.sql)
- `cleanup-rate-limit-logs-daily` 40 3 * * * (20261202170000_expurgo_rate_limit_logs.sql)
- `cleanup-telemetry-daily` 0 3 * * * (20260901000000_cron_jobs_canonical.sql)
- `compute-db-slo-daily` 15 3 * * * (20260901000000_cron_jobs_canonical.sql)
- `db-health-snapshot-hourly` 0 * * * * → edge db-health-snapshot (20260901000000_cron_jobs_canonical.sql)
- `db-health-weekly-report` 0 8 * * 1 → edge db-health-weekly-report (20260901000000_cron_jobs_canonical.sql)
- `db-regression-monitor-15m` */15 * * * * → edge db-regression-monitor (20260901000000_cron_jobs_canonical.sql)
- `ensure-future-partitions-monthly` 0 2 1 * * (20260901000000_cron_jobs_canonical.sql)
- `eventos-despachante-1m` * * * * * (20261218034500_cron_eventos_despachante.sql)
- `nexus_heartbeat` */5 * * * * (20260711153319_785edc4c-3e2b-4a6e-895e-7ee382fe4946.sql)
- `nexus_notifications_ttl` 0 5 * * 0 (20260711152903_d80535e0-3580-4d93-89e9-eb2c49be6a4d.sql)
- `nexus_partition_retention` 0 3 1 * * (20260901000000_cron_jobs_canonical.sql)
- `nexus_slow_queries` 0 6 * * * (20260901000000_cron_jobs_canonical.sql)
- `nexus_telemetry_cleanup` 0 4 * * * (20260711152903_d80535e0-3580-4d93-89e9-eb2c49be6a4d.sql)
- `nexus-auto-healing-daily` 22 5 * * * → edge nexus-auto-healing (20261203200000_cron_nexus_auto_healing.sql)
- `persist-global-health-score-daily` 0 6 * * * (20260901000000_cron_jobs_canonical.sql)
- `predict-delays-every-30min` */30 * * * * → edge predict-delays-scheduled (20261211094250_cron_predict_delays_service_role_fix.sql)
- `purge-webhook-inbound-failures-daily` 35 3 * * * (20261126120000_retencao_logs_contrato_e_webhook.sql)
- `refresh-dashboard-views-5m` */5 * * * * (20260901000000_cron_jobs_canonical.sql)
- `reindex-hot-indexes-weekly` 0 5 * * 0 (20260901000000_cron_jobs_canonical.sql)
- `risk-zones-sync` 7,37 * * * * → edge sync-risk-zones (20261203220000_risk_zones_produtor.sql)
- `rte-cotacoes-vencidas` 40 4 * * * (20261212001000_recotacao_cotacoes_vencidas.sql)
- `rte-gateway-health-check` */15 * * * * → edge rodonaves-api (20260901000000_cron_jobs_canonical.sql)
- `rte-gateway-health-purge` 20 3 * * * (20260901000000_cron_jobs_canonical.sql)
- `rte-slo-daily-rollup` 20 0 * * * (20260901000000_cron_jobs_canonical.sql)
- `rte-sync-tracking-comercial` */30 11-21 * * 1-5 → edge rodonaves-api (20261212220000_rte_cron_sync_ocorrencia.sql)
- `rte-sync-tracking-fim-de-semana` 0 * * * 0,6 → edge rodonaves-api (20261212220000_rte_cron_sync_ocorrencia.sql)
- `rte-sync-tracking-fora-comercial` 0 0-10,22-23 * * 1-5 → edge rodonaves-api (20261212220000_rte_cron_sync_ocorrencia.sql)
- `scheduled-reports-run-due` 7-57/10 * * * * → edge scheduled-reports (20261202160000_cron_relatorios_agendados.sql)
- `sla-alerts-30m` 7,37 * * * * (20261214025100_cron_sla_alerts.sql)
- `snapshot-query-baseline-daily` 30 4 * * * (20260901000000_cron_jobs_canonical.sql)
- `system-heartbeat-1m` * * * * * (20260901000000_cron_jobs_canonical.sql)
- `system-heartbeat-probe-5m` 2-57/5 * * * * → edge health-probe (20261202210000_cron_health_probe.sql)

## Integrações externas
- SDKs: Sentry, Supabase, Upstash, react-query, zod
- hosts mais citados: api.resend.com, loggi.gift.app.br, viacep.com.br, brasilapi.com.br, generativelanguage.googleapis.com, rest.lalamove.com, s3.amazonaws.com, api.openai.com, api.pwnedpasswords.com, app.zappweb.app.br, basemaps.cartocdn.com, customer-apigateway.rte.com.br, dne-apigateway.rte.com.br, evolution.invalido.teste, externo.supabase.co
- webhooks recebidos: braspress-sync, carrier-webhook-receiver, eventos-despachante, eventos-inbox, evolution-whatsapp, freight-quote-for-gifts, get-client-ip, health, health-check, health-probe, lalamove-webhook, log-security-event, melhor-envio-api, nexus-webhook-receiver, notify-client-status, predict-delays-scheduled, resend-email, rodonaves-webhook, sync-risk-zones, webhook-status
- env de integração (só nomes): EVOLUTION_ALLOWED_INSTANCES, EVOLUTION_API_KEY, EVOLUTION_API_URL, EVOLUTION_INSTANCE_NAME, GOOGLE_API_KEY, INTERNAL_FN_SECRET, LALAMOVE_API_KEY, LALAMOVE_API_SECRET, MELHOR_ENVIO_TOKEN, OPENAI_API_KEY, OPENWEATHER_API_KEY, PROMO_EVENTOS_CRON_SECRET, PROMO_EVENTOS_WEBHOOK_SECRETS, RESEND_API_KEY, SECURITY_SLACK_WEBHOOK_URL, UPSTASH_REDIS_REST_TOKEN, UPSTASH_REDIS_REST_URL, VITE_SENTRY_DSN, WHATSAPP_OPERACIONAL_EXPEDICAO

## Permissões / papéis
- papéis no código: service_role (11), admin (7), user (7), system (3), assistant (2), authenticated (2), button (1), tabpanel (1)
- enums de papel: app_role: admin|user
- guards: src/components/auth/ProtectedRoute.tsx · rotas protegidas: 0 · públicas: /*
- feature flags: FEATURE_FLAGS_QUERY_KEY, carrier:rodonaves:auto-customer, carrier:rodonaves:pickup-after-invoice, carrier:rodonaves:pickup-create-by-quotation

## Alertas (baseline.json → alertas)
- rotas_sem_arquivo: 0
- componentes_ambiguos: 0
- menu_sem_destino: 82 — ex.: Administração -> admin, ADR -> /admin/adr, Alertas de Custo -> /alertas-custo
- edges_orfas: 15 — ex.: check-rate-limit, eventos-admin, execute-protocol
- edges_chamadas_sem_pasta: 0
- tabelas_sem_rls: 0
- tabelas_rls_indeterminado: 12 — ex.: audit_logs_y2026m01, audit_logs_y2026m02, audit_logs_y2026m03
- tabelas_usadas_sem_definicao: 0
- tabelas_com_drift_migration_vs_types: 4 — ex.: business_rules_config, feature_flags, freight_integration_mappings
- rpcs_sem_definicao: 3 — ex.: tarefas_api_atualizar, tarefas_api_listar, tarefas_processar_evento
- componentes_orfaos: 2 — ex.: src/components/common/ExportButton.tsx, src/components/common/SearchInput.tsx
- componentes_com_nome_duplicado: 6 — ex.: ConfirmProvider, FormFields, InlineConfirm
- scripts_orfaos: 0
- env_usadas_nao_declaradas: 3 — ex.: DEV, MODE, NODE_ENV
- ciclos_de_import: 0
- possiveis_segredos_no_codigo: 2 — ex.: tests/security/integrations-access.spec.ts:12, tests/security/rls-access.spec.ts:13

## Grafo de código (graphify)
- 24097 nós · 53553 arestas · 2192 comunidades · grafo do commit `15064b3d`
- comunidades maiores: Communities (2080 total, 1181 thin omitted) (890), react (601), @tanstack/react-query (539), Envios.tsx (447), cn (352), ValidationError (288), ref_node_fs (285), getCorsHeaders (279), vitest (271), CotacaoMultiCanal.tsx (207), ref_https (190), formatters.ts (182)
- símbolos mais chamados: cn() (src/lib/utils.ts), useAuth() (src/hooks/auth/useAuth.tsx), formatCurrency() (src/lib/formatters.ts), getCorsHeaders() (supabase/functions/_shared/cors.ts), assertGravou() (src/lib/conflitoVersao.ts), ContractFailure (supabase/functions/_shared/contracts/errors.ts), invokeEdge() (src/lib/edgeClient.ts), makeQueryClient() (src/test/renderWithQuery.tsx), validarCom() (supabase/functions/_shared/contracts/parseBody.ts), fail() (supabase/functions/_shared/contracts/respond.ts), requestIdDe() (supabase/functions/_shared/requestId.ts), descreverFalha() (src/lib/mensagensErro.ts)
- consulta local: `graphify query "<pergunta>"`, `graphify path "<A>" "<B>"`, `graphify explain "<X>"`

## Hotspots (arquivos mais alterados, 90 dias)
- docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md (41)
- AGENTS.md (32)
- package.json (19)
- src/pages/Ocorrencias.tsx (17)
- src/pages/Envios.tsx (16)
- src/integrations/supabase/types.ts (14)
- src/pages/Clientes.tsx (14)
- src/pages/CotacaoMultiCanal.tsx (14)
- package-lock.json (13)
- .github/workflows/ci-nexus.yml (12)
- docs/auditoria-design/PLANO-150.md (12)
- supabase/functions/rodonaves-api/index.ts (12)
- src/pages/Coletas.tsx (11)
- src/components/coletas/PickupDetailsDialog.tsx (10)
- src/components/dashboard/LogisticsMapWidget.tsx (10)

## Workflows
- `aplicar-migration.yml` — Aplicar Migration (workflow_dispatch)
- `auto-update-pr-branch.yml` — Auto Update PR Branches (push, schedule, workflow_dispatch; cron 7,37 * * * *)
- `automation-local.yml` — Automação local (pull_request, push, workflow_dispatch)
- `branch-hygiene-audit.yml` — Branch Hygiene Audit (schedule, workflow_dispatch; cron 56 7 * * 1)
- `ci-nexus.yml` — CI Quality Gate Nexus (pull_request, push)
- `ci.yml` — CI/CD Pipeline (pull_request, push)
- `codeql.yml` — CodeQL (pull_request, schedule, workflow_dispatch; cron 30 9 * * *)
- `contexto-ia.yml` — Contexto para agentes de IA (10 min) (push, schedule, workflow_dispatch; cron 7 * * * *)
- `dependency-review.yml` — Dependency Review (pull_request)
- `deploy-functions.yml` — Deploy Edge Functions (push, workflow_dispatch)
- `e2e.yml` — E2E (push, workflow_dispatch)
- `inventario-estado-semanal.yml` — Inventário do estado real (semanal) (schedule, workflow_dispatch; cron 23 10 * * 1)
- `notifica-falha-main.yml` — Notifica falha na main (workflow_run)
- `quality-report-semanal.yml` — Retrato do Quality Gate (semanal) (schedule, workflow_dispatch; cron 47 10 * * 1)
- `scripts-tests.yml` — Scripts Tests (pull_request, push, workflow_dispatch)
- `security.yml` — Security Scan (pull_request, push, schedule; cron 0 0 * * 0)
- `settings-guard.yml` — Settings Guard (schedule, workflow_dispatch; cron 15 7 * * *)
- `sync-internal-secret.yml` — Sync Internal Secret (workflow_dispatch)
- `types-sync.yml` — types-sync (push, schedule, workflow_dispatch; cron 49 5 * * 1)
- `warning-budget-ratchet.yml` — Warning Budget Ratchet (push, workflow_dispatch)

## Scripts npm
- `maintenance:doctor`: `sh scripts/maintenance/run.sh doctor --root .`
- `maintenance:check`: `sh scripts/maintenance/run.sh check --root . --ref origin/main`
- `maintenance:heal`: `sh scripts/maintenance/run.sh heal --root . --ref origin/main`
- `test:maintenance`: `node --test scripts/maintenance/maintenance.unit.mjs`
- `dev`: `vite`
- `prebuild`: `node scripts/validate-csp.mjs`
- `build`: `vite build`
- `build:dev`: `vite build --mode development`
- `validate:csp`: `node scripts/validate-csp.mjs`
- `cycles`: `node scripts/cycles-gate.mjs`
- `validate:dedupe-keys`: `node scripts/ci/check-dedupe-keys.mjs`
- `validate:no-console`: `node scripts/validate-no-console.mjs`
- `validate:promo-tarefas`: `node scripts/check-promo-tarefas.mjs && node scripts/promo-tarefas-overlay.mjs --check`
- `validate:query-limits`: `node scripts/ci/validate-query-limits.mjs`
- `validate:soft-delete`: `node scripts/ci/check-soft-delete.mjs`
- `validate:rollbacks`: `node scripts/ci/check-rollbacks.mjs`
- `validate:secdef`: `node scripts/ci/check-definer.mjs`
- `validate:agents-facts`: `node scripts/ci/check-agents-facts.mjs`
- `validate:migrations-da-main`: `node scripts/ci/check-migrations-da-main.mjs`
- `validate:doc-paths`: `node scripts/ci/check-doc-paths.mjs`
- `validate:codeql-version`: `node scripts/ci/check-codeql-action-version.mjs`
- `validate:root-files`: `node scripts/ci/check-root-files.mjs`
- `contracts:report`: `node scripts/contracts/report.mjs`
- `contracts:check`: `node scripts/contracts/report.mjs --check`
- `openapi:gen`: `node scripts/contracts/gen-openapi.mjs`
- `openapi:check`: `node scripts/contracts/check-openapi-fresh.mjs`
- `test:contracts`: `node --test scripts/contracts/report.unit.mjs scripts/contracts/yaml.unit.mjs scripts/contracts/gen-openapi.unit.mjs`
- `test:rls`: `vitest run tests/security/rls-access.spec.ts tests/security/integrations-access.spec.ts`
- `test:security`: `vitest run tests/security/`
- `lint`: `eslint .`
- `lint:budget`: `node scripts/check-warning-budget.mjs`
- `lint:budget:ratchet`: `node scripts/ratchet-warning-budget.mjs`
- `quality:report`: `node scripts/generate-quality-report.mjs`
- `graph:setup`: `bash scripts/graphify/setup.sh`
- `graph:update`: `graphify update .`
- `preview`: `vite preview`
- `test`: `vitest`
- `test:ui`: `vitest --ui`
- `test:coverage`: `vitest run --coverage`
- `test:watch`: `vitest --watch`
- `test:e2e`: `playwright test`
- `test:fuzz`: `vitest tests/integration/fuzzing.spec.ts`
- `typecheck`: `tsc --noEmit`
- `check-circular`: `madge --circular --extensions ts,tsx --ts-config tsconfig.json src`
- `size`: `size-limit`
- `security-scan`: `node scripts/audit-gate.mjs`
- `seed`: `tsx scripts/seed-database.ts`
- `prepare`: `husky`
- `automation:doctor`: `node scripts/automation.mjs doctor`
- `automation:test`: `node scripts/automation.mjs test`
- `automation:check`: `node scripts/automation.mjs check --ref HEAD`
- `automation:heal`: `node scripts/automation.mjs heal --ref origin/main`
- `automation:nightly`: `node scripts/automation.mjs nightly --ref origin/main`
- `automation:graph`: `node scripts/automation.mjs graph`
- `automation:status`: `node scripts/automation.mjs graph status`
- `automation:install-hooks`: `node scripts/automation.mjs install-hooks`
- `automation:uninstall-hooks`: `node scripts/automation.mjs uninstall-hooks`

## Documentos (raiz e docs/)
- `.github/pull_request_template.md` — Resumo (10 linhas)
- `AGENTS.md` — AGENTS.md — Loggi Flow V2 (174 linhas)
- `CHANGELOG.md` — Changelog (118 linhas)
- `CLAUDE.md` (2 linhas)
- `CONTRIBUTING.md` — Contribuindo para o Loggi-Flow (42 linhas)
- `DOCUMENTATION.md` — 📋 Documentação Técnica - Loggi-Flow (778 linhas)
- `ESTADO_ATUAL.md` — ESTADO ATUAL DO SISTEMA — LogiFlow / loggi-flow-v2 (539 linhas)
- `ESTADO_ATUAL_EVIDENCIAS.md` — EVIDÊNCIAS — Auditoria de Estado do LogiFlow (604 linhas)
- `README.md` — 🚚 Loggi-Flow (124 linhas)
- `TEMPLATE_STRUCTURE.md` — 🚀 Template de Estrutura - Guia de Setup (1466 linhas)
- `docs/ANALISE_API_RODONAVES.md` — ANÁLISE TÉCNICA DEFINITIVA — API RODONAVES TRANSPORTES (229 linhas)
- `docs/ARCHITECTURE.md` — 🏗️ Arquitetura do Loggi-Flow (187 linhas)
- `docs/ARCHITECTURE_C4.md` — C4 Architecture Model - LogiFlow (69 linhas)
- `docs/ARQUITETURA-ECOSSISTEMA-PROMO.md` — Ecossistema Promo Brindes — quem faz o quê e como o dado anda (125 linhas)
- `docs/AUDITORIA_BACKEND_SENIOR_2026.md` — 🔍 Auditoria Sênior de Back-End — Loggi-Flow (270 linhas)
- `docs/AUDITORIA_RECUPERACAO_BRANCHES.md` — Auditoria de recuperação de branches (prova byte a byte) (58 linhas)
- `docs/AUDITORIA_UX_ETAPAS_ABERTAS.md` — Auditoria das etapas do plano de UX que ainda aparecem abertas (165 linhas)
- `docs/AUTOMACAO_LOCAL.md` — Automação local — Loggi_Flow_V2 (162 linhas)
- `docs/COMO_ADICIONAR_TRANSPORTADORA.md` — Como adicionar uma transportadora nova (51 linhas)
- `docs/DISASTER_RECOVERY.md` — Disaster Recovery Runbook (18 linhas)
- `docs/ER_DIAGRAM.md` — Entity Relationship Diagram - LogiFlow (61 linhas)
- `docs/FLUXOS_MULTIETAPA.md` — Inventario dos fluxos de mais de uma etapa (etapa 085 do plano de UX) (39 linhas)
- `docs/FONTE-DE-DADOS-CADASTROS.md` — Fonte única de dados: cadastros de clientes, fornecedores, transportadoras e colaboradores (90 linhas)
- `docs/FONTE-DE-DADOS-PRODUTOS-E-CADASTROS.md` (0 linhas)
- `docs/HOOKS_COMPONENTS_API.md` — Documentação de Hooks e Componentes Reutilizáveis (643 linhas)
- `docs/INCIDENT_PLAYBOOK.md` — 🛠️ LogiFlow Incident Playbook (155 linhas)
- `docs/INCIDENT_RESPONSE.md` — 🚑 Plano de Resposta a Incidentes (IRP) (27 linhas)
- `docs/INTEGRACAO_CONFIG.md` — Configuração de Integrações - Loggi Flow (211 linhas)
- `docs/INVENTARIO_FUNCIONALIDADES.md` — 🛡️ INVENTÁRIO DE FUNCIONALIDADES LOGIFLOW (136 linhas)
- `docs/LGPD_COMPLIANCE.md` — 🛡️ LGPD COMPLIANCE & PRIVACY POLICY (49 linhas)
- `docs/LINHA_DE_BASE_NAVEGACAO.md` — Linha de base de navegacao (45 linhas)
- `docs/MELHORIAS.md` — Histórico — "Melhorias implementadas" (documento revisado em 2026-12-02) (72 linhas)
- `docs/METRICAS_NAVEGACAO.md` — Métricas de navegação — os seis indicadores (etapa 195) (104 linhas)
- `docs/MIGRATION-GUIDE.md` — 🚀 Guia de Migração Mock → Produção (152 linhas)
- `docs/ONBOARDING.md` — Onboarding do Desenvolvedor (LogiFlow 10/10) (18 linhas)
- `docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md` — Plano Braspress + Multitransportadora — 200 etapas (752 linhas)
- `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md` (564 linhas)
- `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md` — Plano Google Maps Platform — 150 etapas (1401 linhas)
- `docs/PLANO_MELHORIAS_2026.md` — 📋 PLANO EXAUSTIVO DE MELHORIAS — LogiFlow 2026 (142 linhas)
- `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md` — Plano Transportadoras — 200 etapas (Rodonaves a fundo + multitransportadora) (3454 linhas)
- `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md` — Plano de UX de navegação — 200 etapas (2089 linhas)
- `docs/POSTMORTEM_TEMPLATE.md` — 📓 Post-Mortem de Incidentes (31 linhas)
- `docs/README-CRUD.md` — 📚 Documentação CRUD - Loggi-Flow (122 linhas)
- `docs/ROTEIRO_REVISAO_200.md` — Roteiro de revisão com operadores (etapa 200) (87 linhas)
- `docs/ROTEIRO_TESTE_APARELHO_REAL.md` — Roteiro de teste em aparelho real (100 linhas)
- `docs/RUNBOOK_BACKUP.md` — 📑 Runbook: Backup & Disaster Recovery - LogiFlow (61 linhas)
- `docs/RUNBOOK_DB_PERFORMANCE.md` — Runbook — Investigação de Performance de Banco (73 linhas)
- `docs/SECURITY_AUDIT_REPORT.md` — 🕵️ SECURITY PEN-TEST REPORT (SELF-AUDIT) (17 linhas)
- `docs/SLO.md` — 📈 Service Level Objectives (SLOs) — LogiFlow (62 linhas)
- `docs/SOFT_DELETE_POLICY.md` — Política de Soft Delete — LogiFlow (79 linhas)
- `docs/SRE_HANDBOOK.md` — 🚒 LOGIFLOW SRE & ON-CALL HANDBOOK (28 linhas)
- `docs/ZERO_PERDA_AUDITORIA_2026_12_07.md` — Auditoria zero-perda — 07/12/2026 (200 linhas)
- `docs/auditoria-recuperacao-branches.md` — Segunda varredura (2026-12-02) — 41 branches remotas (403 linhas)
- `docs/branches-auditadas.md` — Branches: veredito da auditoria (28/12/2026) (41 linhas)
- `docs/prod-readiness.md` — Prod Readiness — Loggi_Flow_V2 (91 linhas)
- subpastas de docs/: docs/contexto (205), docs/pendencias (174), docs/audit (99), docs/adr (25), docs/plano-execucao-2026-12-25 (20), docs/qa (16), docs/agentes (8), docs/auditoria-design (4), docs/api (3), docs/integracoes (2), docs/data (1), docs/garimpo (1), docs/resgate-bd-docker (1), docs/seguranca (1)
- CHANGELOG topo: [1.1.0] - 2026-09-02

## Últimos commits
- 2026-12-29 `15064b3` fix(banco): desativar o cron de auditoria do banco antigo por cron.alter_job (#1398)
- 2026-12-29 `4c18b9e` feat(eventos): Estoki recebe os avisos de pedido despachado e entregue (#1476)
- 2026-12-29 `82fc1e7` feat(dashboard): metas do painel executivo lidas do banco (#1429)
- 2026-12-29 `597c9fc` feat(ocorrencias): responsável por ocorrência e filtro "minhas ocorrências" (#1428)
- 2026-12-29 `91f5196` feat(cotacao): cadastro de origens de despacho e caixas padrão (#1427)
- 2026-12-29 `0ee292b` fix(seguranca): corrigir efeitos do 2FA cobrado no servidor (#1393)
- 2026-12-29 `025356b` fix(banco): resgate de premio so pela funcao, botoes de desempenho para admin e entrega com data real (#1459)
- 2026-12-29 `5543957` fix(e2e): espera a sessao aparecer no storage por evento, nao por repeticao fixa (#1483)
- 2026-12-29 `cc6d705` chore(db): sincronizar artefatos com o banco [auto] (#1484)
- 2026-12-29 `3459818` chore(ci): bump supabase/setup-cli 3.1.0 para 3.2.0 (#1482)
- 2026-12-28 `6c36806` infra(ci): E2E sai do disparo por PR e actionlint/zizmor so rodam quando a PR toca .github (#1479)
- 2026-12-28 `2284c97` feat(usuarios): admin convida, desativa e reativa usuarios (#1468)
- 2026-12-28 `292ae43` infra(ci): ci-nexus em dois jobs paralelos e sem disparo no push (#1414)
- 2026-12-28 `8186acc` docs(ci): o guard passa a descrever o auto-merge que o repositorio realmente tem (#1478)
- 2026-12-28 `ad1bf8a` feat(design): componentes de busca e exportacao, acoes em lote e contratos atualizados (#1460)

## Arquivos deste diretório
- `docs/contexto/codigo/rotas.json`
- `docs/contexto/codigo/modulos.json`
- `docs/contexto/codigo/componentes.json`
- `docs/contexto/codigo/hooks.json`
- `docs/contexto/codigo/edge-functions.json`
- `docs/contexto/codigo/banco.json`
- `docs/contexto/codigo/ferramentas.json`
- `docs/contexto/codigo/scripts.json`
- `docs/contexto/codigo/testes.json`
- `docs/contexto/codigo/logica.json`
- `docs/contexto/codigo/grafo.json`
- `docs/contexto/codigo/grafo-arestas.json`
- `docs/contexto/codigo/convencoes.json`
- `docs/contexto/codigo/grafo-graphify.json`
- `docs/contexto/codigo/baseline.json`
- `docs/contexto/codigo/manifest.json` (commit, data, hashes, erros — único arquivo com data/hora)
