# Contexto do projeto para agentes de IA

GERADO AUTOMATICAMENTE por scripts/ai-context/gerar.mjs — não editar à mão; será sobrescrito.
Publicado pelo workflow .github/workflows/contexto-ia.yml em docs/contexto/codigo/ da branch `contexto`. Leia: git fetch origin contexto && git show origin/contexto:docs/contexto/00-INDEX.md Gere local com `node scripts/ai-context/gerar.mjs`. Commit-base: `1daa4d97aa8126146ccf88b7c0ae7c67ac831e21` (2026-12-21T16:15:27-03:00).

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
- linguagens: TypeScript (1890), SQL (1031), Markdown (595), JavaScript (103), JSON (50), YAML (23), Shell (10), Python (8)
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
| arquivos_total | 3730 |
| arquivos_codigo | 2000 |
| linhas_codigo | 343516 |
| rotas | 1 |
| rotas_http_backend | 0 |
| vistas_por_id | 0 |
| itens_menu | 80 |
| modulos | 88 |
| componentes | 474 |
| hooks | 230 |
| edge_functions | 54 |
| tabelas | 171 |
| migrations | 372 |
| cron_jobs | 41 |
| testes | 836 |
| workflows | 19 |
| scripts | 82 |
| docs_md | 595 |

## Onde ficam as coisas
- telas: src/pages (1)
- componentes: src/components (324), src/pages (93), src/features (47)
- hooks: src/hooks (173), src/features (47), src/components (10)
- servicos_logica: src/lib (132), src/services (6), src/integrations (3)
- testes: co-localizado (*.test) (593), tests/ (169), outro (58)
- edge_functions: supabase/functions
- migrations: supabase/migrations
- scripts: scripts/ci (20), scripts/db-audit (15), scripts/audit (5)
- docs: docs (46), (raiz) (9), .github (1)
- nomenclatura: {"componentes":"PascalCase (88%)","hooks":"use + PascalCase","servicos":"camelCase (99%)","edge_functions":"kebab-case (98%)","tabelas":"snake_case (89%)"}
- instruções para agentes no repo: AGENTS.md, CLAUDE.md

## Módulos (menu → domínio)
| módulo | itens de menu | telas/rotas | arquivos | hooks locais | edges | tabelas |
|---|---|---|---|---|---|---|
| components/admin | 0 | 0 | 7 | 14 | 0 | 2 |
| components/coletas | 0 | 0 | 10 | 30 | 3 | 17 |
| components/common | 0 | 0 | 51 | 260 | 40 | 100 |
| components/dashboard | 0 | 0 | 17 | 33 | 2 | 23 |
| components/freight | 0 | 0 | 23 | 110 | 19 | 58 |
| components/integrations | 0 | 0 | 5 | 18 | 1 | 9 |
| components/layout | 0 | 0 | 10 | 47 | 5 | 22 |
| components/logistics | 0 | 0 | 5 | 25 | 1 | 11 |
| components/map | 0 | 0 | 8 | 7 | 0 | 2 |
| components/melhorenvio | 0 | 0 | 18 | 23 | 1 | 4 |
| components/notifications | 0 | 0 | 7 | 9 | 1 | 9 |
| components/predictions | 0 | 0 | 15 | 30 | 2 | 14 |
| components/rodonaves | 0 | 0 | 30 | 25 | 3 | 15 |
| components/security | 0 | 0 | 30 | 28 | 4 | 18 |
| components/shipping | 0 | 0 | 7 | 24 | 2 | 8 |
| components/transportadoras | 0 | 0 | 8 | 5 | 1 | 6 |
| components/ui | 0 | 0 | 52 | 9 | 0 | 0 |
| features/db-observability | 0 | 0 | 88 | 62 | 1 | 8 |
| features/preferences | 0 | 0 | 5 | 3 | 0 | 5 |
| features/telemetria | 0 | 0 | 11 | 16 | 0 | 6 |
| hooks/analytics | 0 | 0 | 12 | 14 | 1 | 14 |
| hooks/auth | 0 | 0 | 12 | 12 | 3 | 9 |
| hooks/common | 0 | 0 | 37 | 37 | 0 | 12 |
| hooks/data | 0 | 0 | 11 | 9 | 0 | 5 |
| hooks/integrations | 0 | 0 | 8 | 7 | 5 | 9 |
| hooks/logistics | 0 | 0 | 63 | 64 | 14 | 46 |
| hooks/notifications | 0 | 0 | 8 | 12 | 2 | 8 |
| hooks/security | 0 | 0 | 8 | 15 | 6 | 11 |
| hooks/ui | 0 | 0 | 11 | 31 | 0 | 10 |
| lib | 0 | 0 | 77 | 258 | 40 | 100 |
| lib/predictions | 0 | 0 | 7 | 0 | 0 | 0 |
| lib/rodonaves | 0 | 0 | 39 | 8 | 0 | 9 |
| pages | 0 | 1 | 75 | 204 | 38 | 95 |
| pages/admin | 0 | 0 | 6 | 74 | 3 | 10 |
| pages/auth | 0 | 0 | 5 | 2 | 3 | 1 |
| pages/cotacao-multicanal | 0 | 0 | 6 | 108 | 18 | 57 |

## Rotas (url → arquivo)
- `/*` [tela] → src/pages/NotFound.tsx

## Rotas HTTP de backend
- (nenhum)

## Vistas por id (menu/ViewRouter → arquivo)
- (nenhum)

## Edge functions
- `accuracy-meta-monitor` — tabelas: notifications, prediction_accuracy_settings; chamada por 0 arquivo(s) do front, por SQL/cron
- `accuracy-weekly-digest` — tabelas: notifications, prediction_accuracy_settings; chamada por 1 arquivo(s) do front, por SQL/cron
- `ai-logistics-assistant` — tabelas: entregas, feature_flags, ocorrencias, transportadoras; chamada por 2 arquivo(s) do front
- `braspress-sync` (verify_jwt=false) — tabelas: envios_transportadora, eventos_rastreio, feature_flags, logistica_reversa, ocorrencias, transportadoras; chamada por 1 arquivo(s) do front, por SQL/cron
- `carrier-gateway` — tabelas: feature_flags, transportadoras; chamada por 2 arquivo(s) do front
- `carrier-webhook-receiver` (verify_jwt=false) — tabelas: automation_audit_logs, entregas, freight_integration_mappings, ocorrencias, transportadoras, webhook_inbound_failures; chamada por 1 arquivo(s) do front
- `check-password-breach` — tabelas: -; chamada por 2 arquivo(s) do front
- `check-rate-limit` — tabelas: rate_limit_logs, security_events; chamada por 1 arquivo(s) do front
- `db-health-snapshot` — tabelas: db_health_snapshots; chamada por 0 arquivo(s) do front, por SQL/cron
- `db-health-weekly-report` — tabelas: db_slo_daily, profiles, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `db-regression-monitor` — tabelas: feature_flags, nexus_tactical_logs, notifications, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `eventos-admin` — tabelas: -; chamada por 1 arquivo(s) do front
- `eventos-despachante` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `eventos-inbox` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `evolution-whatsapp` (verify_jwt=false) — tabelas: audit_logs; chamada por 1 arquivo(s) do front
- `execute-protocol` — tabelas: -; chamada por 1 arquivo(s) do front
- `external-db-bridge` — tabelas: query_telemetry; chamada por 1 arquivo(s) do front
- `freight-quote-for-gifts` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `freight-webhook-dispatch` — tabelas: freight_webhooks; chamada por 1 arquivo(s) do front
- `frete-final-apurar` — tabelas: -; chamada por 1 arquivo(s) do front
- `geocode-address` — tabelas: -; chamada por 4 arquivo(s) do front
- `get-weather-data` — tabelas: -; chamada por 1 arquivo(s) do front
- `health` (verify_jwt=false) — tabelas: profiles; chamada por 1 arquivo(s) do front, por SQL/cron
- `health-check` (verify_jwt=false) — tabelas: profiles; chamada por 1 arquivo(s) do front
- `health-probe` (verify_jwt=false) — tabelas: profiles, system_heartbeat; chamada por 0 arquivo(s) do front, por SQL/cron
- `ingest-biosync` — tabelas: bio_sync_alert_rules, bio_sync_telemetry, nexus_tactical_logs; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `lalamove-api` — tabelas: -; chamada por 2 arquivo(s) do front
- `lalamove-tracking` — tabelas: feature_flags; chamada por 2 arquivo(s) do front
- `lalamove-webhook` (verify_jwt=false) — tabelas: coletas, rastreamento_alertas, rastreamento_historico, webhook_events_processed; chamada por 0 arquivo(s) do front
- `lgpd-erase-user` — tabelas: audit_logs, profiles, user_roles; chamada por 2 arquivo(s) do front
- `log-login-attempt` — tabelas: login_attempts; chamada por 1 arquivo(s) do front
- `log-security-event` (verify_jwt=false) — tabelas: security_events; chamada por 1 arquivo(s) do front
- `melhor-envio-api` (verify_jwt=false) — tabelas: -; chamada por 3 arquivo(s) do front
- `new-device-alert` — tabelas: security_events; chamada por 1 arquivo(s) do front
- `nexus-auto-healing` — tabelas: audit_logs, coletas, entregas, system_integrity_logs; chamada por 1 arquivo(s) do front, por SQL/cron
- `nexus-webhook-receiver` (verify_jwt=false) — tabelas: cotacoes_multicanal, freight_integration_mappings, idempotency_keys, transportadoras, webhook_inbound_failures; chamada por 1 arquivo(s) do front
- `normalize-freight-response` — tabelas: cotacoes_multicanal, prediction_accuracy_settings, transportadoras, user_notification_preferences; chamada por 3 arquivo(s) do front
- `notify-client-status` (verify_jwt=false) — tabelas: audit_logs, entregas, envios_transportadora, eventos_rastreio, feature_flags, notificacoes_envio; chamada por 0 arquivo(s) do front, por SQL/cron
- `ocr-receipt-processor` — tabelas: delivery_receipt_audit; chamada por 1 arquivo(s) do front
- `predict-delays` — tabelas: ai_delay_predictions, coletas, delay_predictions_history, entregas, feature_flags, ocorrencias, prediction_accuracy_settings, user_notification_preferences; chamada por 2 arquivo(s) do front, por SQL/cron
- `predict-delays-scheduled` (verify_jwt=false) — tabelas: delay_predictions_history, feature_flags, notifications, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `push-send` — tabelas: push_subscriptions; chamada por 2 arquivo(s) do front
- `resend-email` (verify_jwt=false) — tabelas: -; chamada por 2 arquivo(s) do front
- `rodonaves-api` — tabelas: clientes, codigos_rastreio, coletas, delivery_receipt_audit, entregas, envios_transportadora, eventos_rastreio, feature_flags, fretes_sem_pedido, logistica_reversa, malha_cep, notificacoes_envio, ocorrencias, rte_city_ids, rte_gateway_health, transportadoras, unidades_transportadora; chamada por 5 arquivo(s) do front, por SQL/cron
- `rodonaves-webhook` (verify_jwt=false) — tabelas: delivery_receipt_audit, entregas, ocorrencias, webhook_events_processed; chamada por 0 arquivo(s) do front
- `scheduled-reports` — tabelas: coletas, entregas, envios_transportadora, scheduled_reports; chamada por 1 arquivo(s) do front, por SQL/cron
- `secure-store` — tabelas: -; chamada por 2 arquivo(s) do front
- `send-cotacao-email` — tabelas: -; chamada por 1 arquivo(s) do front
- `send-password-reset` — tabelas: password_reset_requests, user_roles; chamada por 2 arquivo(s) do front
- `smart-carrier-selection` — tabelas: carrier_rankings, entregas, freight_decisions, freight_selection_rules, tabelas_frete; chamada por 2 arquivo(s) do front
- `sync-risk-zones` (verify_jwt=false) — tabelas: entregas, feature_flags, risk_zones; chamada por 0 arquivo(s) do front, por SQL/cron
- `validate-login` — tabelas: geo_access_rules, geo_blocked_attempts, geo_blocking_rules, geo_blocking_settings, ip_access_rules, login_attempts; chamada por 1 arquivo(s) do front
- `webhook-status` (verify_jwt=false) — tabelas: audit_logs, client_webhooks, webhook_deliveries; chamada por 2 arquivo(s) do front, por SQL/cron
- `whatsapp-notification` — tabelas: audit_logs, coletas, entregas, feature_flags, malha_cep, notificacoes_envio; chamada por 1 arquivo(s) do front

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
- hosts mais citados: api.resend.com, viacep.com.br, loggi.gift.app.br, api.ipify.org, brasilapi.com.br, generativelanguage.googleapis.com, rest.lalamove.com, s3.amazonaws.com, api.openai.com, api.pwnedpasswords.com, app.zappweb.app.br, basemaps.cartocdn.com, customer-apigateway.rte.com.br, dne-apigateway.rte.com.br, hello-v3.vercel.app
- webhooks recebidos: braspress-sync, carrier-webhook-receiver, eventos-despachante, eventos-inbox, evolution-whatsapp, freight-quote-for-gifts, health, health-check, health-probe, lalamove-webhook, log-security-event, melhor-envio-api, nexus-webhook-receiver, notify-client-status, predict-delays-scheduled, resend-email, rodonaves-webhook, sync-risk-zones, webhook-status
- env de integração (só nomes): EVOLUTION_ALLOWED_INSTANCES, EVOLUTION_API_KEY, EVOLUTION_API_URL, EVOLUTION_INSTANCE_NAME, GOOGLE_API_KEY, INTERNAL_FN_SECRET, LALAMOVE_API_KEY, LALAMOVE_API_SECRET, MELHOR_ENVIO_TOKEN, OPENAI_API_KEY, OPENWEATHER_API_KEY, PROMO_EVENTOS_CRON_SECRET, PROMO_EVENTOS_WEBHOOK_SECRETS, RESEND_API_KEY, SECURITY_SLACK_WEBHOOK_URL, UPSTASH_REDIS_REST_TOKEN, UPSTASH_REDIS_REST_URL, VITE_SENTRY_DSN, WHATSAPP_OPERACIONAL_EXPEDICAO

## Permissões / papéis
- papéis no código: service_role (11), user (6), admin (5), system (3), assistant (2), authenticated (2)
- enums de papel: app_role: admin|user
- guards: src/components/auth/ProtectedRoute.tsx · rotas protegidas: 0 · públicas: /*
- feature flags: FEATURE_FLAGS_QUERY_KEY, carrier:rodonaves:auto-customer, carrier:rodonaves:pickup-after-invoice, carrier:rodonaves:pickup-create-by-quotation

## Alertas (baseline.json → alertas)
- rotas_sem_arquivo: 0
- componentes_ambiguos: 0
- menu_sem_destino: 80 — ex.: ADR -> /admin/adr, Alertas de Custo -> /alertas-custo, Análises -> /analises
- edges_orfas: 1 — ex.: ingest-biosync
- edges_chamadas_sem_pasta: 0
- tabelas_sem_rls: 0
- tabelas_rls_indeterminado: 12 — ex.: audit_logs_y2026m01, audit_logs_y2026m02, audit_logs_y2026m03
- tabelas_usadas_sem_definicao: 0
- tabelas_com_drift_migration_vs_types: 4 — ex.: business_rules_config, feature_flags, freight_integration_mappings
- rpcs_sem_definicao: 3 — ex.: tarefas_api_atualizar, tarefas_api_listar, tarefas_processar_evento
- componentes_orfaos: 23 — ex.: src/components/common/DeleteButton.tsx, src/components/common/EmptyStatePresets.tsx, src/components/common/ExportButton.tsx
- componentes_com_nome_duplicado: 7 — ex.: ConfirmProvider, FormFields, InlineConfirm
- scripts_orfaos: 0
- env_usadas_nao_declaradas: 2 — ex.: MODE, NODE_ENV
- ciclos_de_import: 2
- possiveis_segredos_no_codigo: 2 — ex.: tests/security/integrations-access.spec.ts:12, tests/security/rls-access.spec.ts:13

## Grafo de código (graphify)
- 21490 nós · 46271 arestas · 2080 comunidades · grafo do commit `1daa4d97`
- comunidades maiores: Communities (1329 total, 625 thin omitted) (693), @tanstack/react-query (570), Envios.tsx (437), lucide-react (398), vitest (292), ref_node_fs (274), react (262), cn (242), date-fns (223), ValidationError (192), renderWithQuery.tsx (184), ref_node_child_process (172)
- símbolos mais chamados: cn() (src/lib/utils.ts), useAuth() (src/hooks/auth/useAuth.tsx), assertGravou() (src/lib/conflitoVersao.ts), makeQueryClient() (src/test/renderWithQuery.tsx), apiGet() (supabase/functions/rodonaves-api/index.ts), q() (scripts/supabase_snapshot/snapshot.py), .write() (scripts/regras_negocio/test_generate.py), useConfirm() (src/components/common/ConfirmProvider.tsx), withFallback() (supabase/functions/rodonaves-api/fallback.ts), textoDeFalha() (src/lib/mensagensErro.ts), .publish() (scripts/regras_negocio/test_publish.py), getCorsHeaders() (supabase/functions/_shared/cors.ts)
- consulta local: `graphify query "<pergunta>"`, `graphify path "<A>" "<B>"`, `graphify explain "<X>"`

## Hotspots (arquivos mais alterados, 90 dias)
- docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md (38)
- AGENTS.md (30)
- docs/audit/2026-12-05_auditoria_exaustiva/B_fichas_pendencias.md (28)
- docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md (15)
- src/pages/CotacaoMultiCanal.tsx (15)
- src/integrations/supabase/types.ts (13)
- supabase/functions/rodonaves-api/index.ts (12)
- docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md (11)
- src/components/layout/menuSections.ts (11)
- package.json (10)
- package-lock.json (9)
- src/pages/CotacaoFrete.tsx (9)
- src/pages/Ocorrencias.tsx (9)
- scripts/ops/set_missing_secrets.sh (8)
- src/lib/routes.ts (8)

## Workflows
- `aplicar-migration.yml` — Aplicar Migration (workflow_dispatch)
- `auto-update-pr-branch.yml` — Auto Update PR Branches (push, schedule, workflow_dispatch, workflow_run; cron 7,37 * * * *)
- `automation-local.yml` — Automação local (pull_request, push, workflow_dispatch)
- `branch-hygiene-audit.yml` — Branch Hygiene Audit (schedule, workflow_dispatch; cron 56 7 * * 1)
- `ci-nexus.yml` — CI Quality Gate Nexus (pull_request, push)
- `ci.yml` — CI/CD Pipeline (pull_request, push)
- `codeql.yml` — CodeQL (schedule, workflow_dispatch; cron 30 9 * * *)
- `contexto-ia.yml` — Contexto para agentes de IA (10 min) (push, schedule, workflow_dispatch; cron 7 * * * *)
- `dependency-review.yml` — Dependency Review (pull_request)
- `deploy-functions.yml` — Deploy Edge Functions (push, workflow_dispatch)
- `e2e.yml` — E2E (pull_request, workflow_dispatch)
- `inventario-estado-semanal.yml` — Inventário do estado real (semanal) (schedule, workflow_dispatch; cron 23 10 * * 1)
- `notifica-falha-main.yml` — Notifica falha na main (workflow_run)
- `quality-report-semanal.yml` — Retrato do Quality Gate (semanal) (schedule, workflow_dispatch; cron 47 10 * * 1)
- `scripts-tests.yml` — Scripts Tests (pull_request, push, workflow_dispatch)
- `security.yml` — Security Scan (pull_request, push, schedule; cron 0 0 * * 0)
- `settings-guard.yml` — Settings Guard (schedule, workflow_dispatch; cron 15 7 * * *)
- `sync-internal-secret.yml` — Sync Internal Secret (workflow_dispatch)
- `types-sync.yml` — types-sync (push, schedule, workflow_dispatch; cron 49 5 * * 1)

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
- `validate:dedupe-keys`: `node scripts/ci/check-dedupe-keys.mjs`
- `validate:no-console`: `node scripts/validate-no-console.mjs`
- `validate:promo-tarefas`: `node scripts/check-promo-tarefas.mjs`
- `validate:query-limits`: `node scripts/ci/validate-query-limits.mjs`
- `validate:soft-delete`: `node scripts/ci/check-soft-delete.mjs`
- `validate:rollbacks`: `node scripts/ci/check-rollbacks.mjs`
- `validate:secdef`: `node scripts/ci/check-definer.mjs`
- `validate:agents-facts`: `node scripts/ci/check-agents-facts.mjs`
- `validate:doc-paths`: `node scripts/ci/check-doc-paths.mjs`
- `validate:root-files`: `node scripts/ci/check-root-files.mjs`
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
- `test:coverage`: `vitest --coverage`
- `test:watch`: `vitest --watch`
- `test:e2e`: `playwright test`
- `test:fuzz`: `vitest tests/integration/fuzzing.spec.ts`
- `typecheck`: `tsc --noEmit`
- `check-circular`: `madge --circular --extensions ts,tsx --ts-config tsconfig.json src`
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
- `DOCUMENTATION.md` — 📋 Documentação Técnica - Loggi-Flow (780 linhas)
- `ESTADO_ATUAL.md` — ESTADO ATUAL DO SISTEMA — LogiFlow / loggi-flow-v2 (539 linhas)
- `ESTADO_ATUAL_EVIDENCIAS.md` — EVIDÊNCIAS — Auditoria de Estado do LogiFlow (604 linhas)
- `README.md` — 🚚 Loggi-Flow (120 linhas)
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
- `docs/INVENTARIO_FUNCIONALIDADES.md` — 🛡️ INVENTÁRIO DE FUNCIONALIDADES LOGIFLOW — 10/10 (135 linhas)
- `docs/LGPD_COMPLIANCE.md` — 🛡️ LGPD COMPLIANCE & PRIVACY POLICY (49 linhas)
- `docs/LINHA_DE_BASE_NAVEGACAO.md` — Linha de base de navegacao (45 linhas)
- `docs/MELHORIAS.md` — Histórico — "Melhorias implementadas" (documento revisado em 2026-12-02) (72 linhas)
- `docs/METRICAS_NAVEGACAO.md` — Métricas de navegação — os seis indicadores (etapa 195) (104 linhas)
- `docs/MIGRATION-GUIDE.md` — 🚀 Guia de Migração Mock → Produção (152 linhas)
- `docs/ONBOARDING.md` — Onboarding do Desenvolvedor (LogiFlow 10/10) (18 linhas)
- `docs/audit/historico/PERFEICAO_10_10.md` — CERTIFICADO DE PERFEIÇÃO 10/10 — LOGIFLOW (54 linhas)
- `docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md` — Plano Braspress + Multitransportadora — 200 etapas (752 linhas)
- `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md` — Plano Front‑End Sênior + Contratos de API — 190 etapas (537 linhas)
- `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md` — Plano Google Maps Platform — 150 etapas (1401 linhas)
- `docs/PLANO_MELHORIAS_2026.md` — 📋 PLANO EXAUSTIVO DE MELHORIAS — LogiFlow 2026 (142 linhas)
- `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md` — Plano Transportadoras — 200 etapas (Rodonaves a fundo + multitransportadora) (3454 linhas)
- `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md` — Plano de UX de navegação — 200 etapas (2089 linhas)
- `docs/POSTMORTEM_TEMPLATE.md` — 📓 Post-Mortem de Incidentes (31 linhas)
- `docs/README-CRUD.md` — 📚 Documentação CRUD - Loggi-Flow (131 linhas)
- `docs/audit/historico/RELATORIO_PERFEICAO_FINAL.md` — 🏆 RELATÓRIO DE PERFEIÇÃO 10/10 — LogiFlow (49 linhas)
- `docs/ROTEIRO_REVISAO_200.md` — Roteiro de revisão com operadores (etapa 200) (87 linhas)
- `docs/ROTEIRO_TESTE_APARELHO_REAL.md` — Roteiro de teste em aparelho real (100 linhas)
- `docs/RUNBOOK_BACKUP.md` — 📑 Runbook: Backup & Disaster Recovery - LogiFlow (61 linhas)
- `docs/RUNBOOK_DB_PERFORMANCE.md` — Runbook — Investigação de Performance de Banco (73 linhas)
- `docs/SECURITY_AUDIT_REPORT.md` — 🕵️ SECURITY PEN-TEST REPORT (SELF-AUDIT) (17 linhas)
- `docs/SLO.md` — 📈 Service Level Objectives (SLOs) — LogiFlow (62 linhas)
- `docs/SOFT_DELETE_POLICY.md` — Política de Soft Delete — LogiFlow (77 linhas)
- `docs/SRE_HANDBOOK.md` — 🚒 LOGIFLOW SRE & ON-CALL HANDBOOK (28 linhas)
- `docs/ZERO_PERDA_AUDITORIA_2026_12_07.md` — Auditoria zero-perda — 07/12/2026 (200 linhas)
- `docs/auditoria-recuperacao-branches.md` — Segunda varredura (2026-12-02) — 41 branches remotas (403 linhas)
- `docs/prod-readiness.md` — Prod Readiness — Loggi_Flow_V2 (91 linhas)
- subpastas de docs/: docs/contexto (205), docs/pendencias (173), docs/audit (92), docs/adr (25), docs/qa (15), docs/agentes (8), docs/integracoes (2), docs/data (1), docs/seguranca (1)
- CHANGELOG topo: [1.1.0] - 2026-09-02

## Últimos commits
- 2026-12-21 `1daa4d9` fix(a11y): alt na foto de perfil e carregamento preguicoso das imagens (#156) (#1236)
- 2026-12-21 `9c0bf0d` chore(bitrix): remove resíduos da integração descomissionada das docs e do .env.example (#1232)
- 2026-12-21 `e682a6b` fix(docs): AGENTS.md acompanha a 372a migration (#1234)
- 2026-12-21 `be99780` fix(scripts): catalogo de secrets acompanha BRASPRESS_CNPJ_TOMADOR lido pela edge (#1233)
- 2026-12-21 `8538f62` feat(contratos): primitivas de contrato das edge functions (etapas 019-032) (#1205)
- 2026-12-21 `7bfdfbb` feat(eventos): entrada de entregas e coletas pelo barramento (#1206)
- 2026-12-21 `4b87b75` fix(edges): recupera os 3 residuos reais das PRs 591, 773 e 867 (#1226)
- 2026-12-21 `550f4f9` fix(seguranca): gitleaks volta a ter regras; o Security Scan estava cego (#1225)
- 2026-12-21 `a839238` chore: retrato do quality gate [auto] (#1229)
- 2026-12-21 `9760463` chore: inventario do estado real [auto] (#1228)
- 2026-12-21 `995cf04` docs(whatsapp): corrige o contrato real da porta do Zapp e mede o bloqueio (#1230)
- 2026-12-18 `2858de6` feat(ocorrencias): botao Ligar abre a central do Hello V3 (#1224)
- 2026-12-18 `96cf919` docs(deploy): registra producao congelada desde 07/12 por cota de deploy da Vercel (#1223)
- 2026-12-18 `c8d25ed` fix(reversa): taxa de devolucao calculada, no lugar do 4.2% chumbado no JSX (#1216)
- 2026-12-18 `06519da` fix(seguranca): alerta critico sai de dominio real e a recusa deixa rastro (#1215)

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
