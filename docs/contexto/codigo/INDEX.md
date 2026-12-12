# Contexto do projeto para agentes de IA

GERADO AUTOMATICAMENTE por scripts/ai-context/gerar.mjs — não editar à mão; será sobrescrito.
Publicado pelo workflow .github/workflows/contexto-ia.yml em docs/contexto/codigo/ da branch `contexto`. Leia: git fetch origin contexto && git show origin/contexto:docs/contexto/00-INDEX.md Gere local com `node scripts/ai-context/gerar.mjs`. Commit-base: `a70ae08cfc22a51e2538008531e5d093948e718a` (2026-12-11T20:57:16-03:00).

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
- linguagens: TypeScript (1496), SQL (420), Markdown (367), JavaScript (99), JSON (40), YAML (22), Shell (9), Python (8)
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
| arquivos_total | 2478 |
| arquivos_codigo | 1602 |
| linhas_codigo | 283465 |
| rotas | 88 |
| rotas_http_backend | 0 |
| vistas_por_id | 0 |
| itens_menu | 83 |
| modulos | 78 |
| componentes | 429 |
| hooks | 224 |
| edge_functions | 48 |
| tabelas | 162 |
| migrations | 333 |
| cron_jobs | 35 |
| testes | 623 |
| workflows | 18 |
| scripts | 77 |
| docs_md | 367 |

## Onde ficam as coisas
- telas: src/pages (65), src/components (1)
- componentes: src/components (286), src/pages (86), src/features (47)
- hooks: src/hooks (163), src/features (47), src/components (14)
- servicos_logica: src/lib (78), src/services (5), src/utils (4)
- testes: co-localizado (*.test) (424), tests/ (132), outro (58)
- edge_functions: supabase/functions
- migrations: supabase/migrations
- scripts: scripts/ci (19), scripts/db-audit (15), scripts/audit (5)
- docs: docs (43), (raiz) (9), .github (1)
- nomenclatura: {"componentes":"PascalCase (86%)","hooks":"use + PascalCase","servicos":"camelCase (98%)","edge_functions":"kebab-case (98%)","tabelas":"snake_case (90%)"}
- instruções para agentes no repo: AGENTS.md, CLAUDE.md

## Módulos (menu → domínio)
| módulo | itens de menu | telas/rotas | arquivos | hooks locais | edges | tabelas |
|---|---|---|---|---|---|---|
| components/accessibility | 0 | 0 | 5 | 3 | 0 | 0 |
| components/automation | 0 | 0 | 5 | 7 | 0 | 6 |
| components/coletas | 0 | 0 | 6 | 14 | 2 | 15 |
| components/common | 0 | 4 | 50 | 27 | 2 | 7 |
| components/dashboard | 0 | 0 | 17 | 32 | 2 | 20 |
| components/freight | 0 | 0 | 20 | 104 | 18 | 55 |
| components/integrations | 0 | 0 | 6 | 8 | 0 | 10 |
| components/layout | 0 | 0 | 11 | 45 | 4 | 20 |
| components/map | 0 | 0 | 8 | 7 | 0 | 2 |
| components/melhorenvio | 0 | 0 | 18 | 11 | 1 | 4 |
| components/notifications | 0 | 0 | 6 | 9 | 1 | 9 |
| components/onboarding | 0 | 0 | 6 | 8 | 0 | 8 |
| components/predictions | 0 | 0 | 16 | 18 | 2 | 14 |
| components/rodonaves | 0 | 0 | 18 | 12 | 1 | 7 |
| components/security | 0 | 0 | 26 | 17 | 3 | 18 |
| components/transportadoras | 0 | 0 | 7 | 5 | 1 | 6 |
| components/ui | 0 | 0 | 54 | 9 | 0 | 0 |
| features/db-observability | 0 | 0 | 88 | 51 | 1 | 8 |
| features/preferences | 0 | 0 | 5 | 3 | 0 | 5 |
| features/telemetria | 0 | 0 | 11 | 5 | 0 | 6 |
| hooks/analytics | 0 | 0 | 12 | 14 | 1 | 14 |
| hooks/auth | 0 | 0 | 12 | 12 | 2 | 9 |
| hooks/common | 0 | 0 | 35 | 36 | 0 | 12 |
| hooks/data | 0 | 0 | 13 | 12 | 0 | 12 |
| hooks/integrations | 0 | 0 | 10 | 8 | 5 | 10 |
| hooks/logistics | 0 | 0 | 51 | 53 | 9 | 40 |
| hooks/notifications | 0 | 0 | 7 | 11 | 2 | 8 |
| hooks/security | 0 | 0 | 8 | 14 | 7 | 10 |
| hooks/ui | 0 | 0 | 11 | 30 | 0 | 10 |
| lib | 0 | 0 | 57 | 5 | 0 | 11 |
| lib/predictions | 0 | 0 | 7 | 0 | 0 | 0 |
| lib/rodonaves | 0 | 0 | 13 | 0 | 0 | 0 |
| pages | 71 | 69 | 73 | 187 | 36 | 89 |
| pages/admin | 2 | 2 | 2 | 95 | 5 | 24 |
| pages/auth | 0 | 0 | 5 | 2 | 3 | 1 |

## Rotas (url → arquivo)
- `/` [tela] → src/pages/Index.tsx (protegida)
- `/*` [tela] → src/pages/NotFound.tsx
- `/admin/adr` [tela] → src/pages/AdminADR.tsx (protegida)
- `/admin/db-health` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/portao-qualidade` [tela] → src/pages/admin/QualityGate.tsx (protegida)
- `/admin/quality-gate` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/saude-banco` [tela] → src/pages/admin/DbHealth.tsx (protegida)
- `/admin/telemetria` [tela] → src/pages/AdminTelemetria.tsx (protegida)
- `/alertas-custo` [tela] → src/pages/AlertasCusto.tsx (protegida)
- `/analytics` [tela] → src/pages/Analytics.tsx (protegida)
- `/api-docs` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/aprovacao-reset-senha` [tela] → src/pages/AprovacaoResetSenha.tsx (protegida)
- `/audit-trail` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/auditoria` [tela] → src/pages/AuditTrail.tsx (protegida)
- `/auth` [tela] → src/pages/Auth.tsx
- `/automacao-regras` [tela] → src/pages/AutomacaoRegras.tsx (protegida)
- `/bitrix24` [tela] → src/pages/IntegracaoBitrix.tsx (protegida)
- `/calendario` [tela] → src/pages/CalendarioLogistico.tsx (protegida)
- `/central-rastreamento` [tela] → src/pages/CentralRastreamento.tsx (protegida)
- `/clientes` [tela] → src/pages/Clientes.tsx (protegida)
- `/coleta/:id` [tela] → src/components/common/RedirecionarAntigo.tsx
- `/coletas` [tela] → src/pages/Coletas.tsx (protegida)
- `/coletas/:id` [tela] → src/pages/Coletas.tsx (protegida)
- `/conciliacao` [tela] → src/pages/ConciliacaoFinanceira.tsx (protegida)
- `/conciliacao-automatica` [tela] → src/pages/ConciliacaoAutomatica.tsx (protegida)
- `/config-frete` [tela] → src/pages/ConfiguracoesFrete.tsx (protegida)
- `/configuracoes` [tela] → src/pages/Configuracoes.tsx (protegida)
- `/conquistas` [tela] → src/pages/Conquistas.tsx (protegida)
- `/cotacao-frete` [tela] → src/pages/CotacaoFrete.tsx (protegida)
- `/cotacao-multicanal` [tela] → src/pages/CotacaoMultiCanal.tsx (protegida)
- `/cotacoes` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/custos` [tela] → src/pages/CustosDashboard.tsx (protegida)
- `/dashboard` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/dashboard-cotacoes` [tela] → src/pages/DashboardCotacoes.tsx (protegida)
- `/dashboard-executivo` [tela] → src/pages/DashboardExecutivo.tsx (protegida)
- `/despachos` [tela] → src/pages/Despachos.tsx (protegida)
- `/documentacao-api` [tela] → src/pages/APIDocumentation.tsx (protegida)
- `/entrega/:id` [tela] → src/components/common/RedirecionarAntigo.tsx
- `/entregas` [tela] → src/pages/CentralRastreamento.tsx (protegida)
- `/entregas/:id` [tela] → src/pages/RastreamentoRealTime.tsx (protegida)
- `/envio/:id` [tela] → src/components/common/RedirecionarAntigo.tsx
- `/envios` [tela] → src/pages/Envios.tsx (protegida)
- `/envios/:id` [tela] → src/pages/Envios.tsx (protegida)
- `/exportacao` [tela] → src/pages/ExportacaoDados.tsx (protegida)
- `/fornecedores` [tela] → src/pages/Fornecedores.tsx (protegida)
- `/fretes-internos` [tela] → src/pages/FretesInternos.tsx (protegida)
- `/gerenciamento-usuarios` [tela] → src/pages/GerenciamentoUsuarios.tsx (protegida)
- `/gestao-box` [tela] → src/pages/GestaoBox.tsx (protegida)
- `/gestao-rodonaves` [tela] → src/pages/GestaoRodonaves.tsx (protegida)
- `/home` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/importacao-massa` [tela] → src/pages/ImportacaoMassa.tsx (protegida)
- `/integracoes-transportadoras` [tela] → src/pages/IntegracoesTransportadoras.tsx (protegida)
- `/inteligencia-frete` [tela] → src/pages/InteligenciaFrete.tsx (protegida)
- `/kanban-entregas` [tela] → src/pages/KanbanEntregas.tsx (protegida)
- `/limite-requisicoes` [tela] → src/pages/RateLimitDashboard.tsx (protegida)
- `/lixeira` [tela] → src/pages/Lixeira.tsx (protegida)
- `/logistica-reversa` [tela] → src/pages/LogisticaReversa.tsx (protegida)
- `/loja` [tela] → src/pages/LojaRecompensas.tsx (protegida)
- `/mapa` [tela] → src/pages/MapaSite.tsx (protegida)
- `/mapa-rotas` [tela] → src/pages/MapaRotas.tsx (protegida)
- `/melhor-envio` [tela] → src/pages/GestaoMelhorEnvio.tsx (protegida)
- `/notificacoes` [tela] → src/pages/Notificacoes.tsx (protegida)
- `/ocorrencia/:id` [tela] → src/components/common/RedirecionarAntigo.tsx
- `/ocorrencias` [tela] → src/pages/Ocorrencias.tsx (protegida)
- `/ocorrencias/:id` [tela] → src/pages/Ocorrencias.tsx (protegida)
- `/painel-otif` [tela] → src/pages/PainelOTIF.tsx (protegida)
- `/painel-sla` [tela] → src/pages/PainelSLA.tsx (protegida)
- `/pendencias` [tela] → src/pages/Pendencias.tsx (protegida)
- `/perfil` [tela] → src/pages/Profile.tsx (protegida)
- `/ranking` [tela] → src/pages/Ranking.tsx (protegida)
- `/rastreamento` [tela] → src/pages/CentralRastreamento.tsx (protegida)
- `/rastreamento-motorista` [tela] → src/pages/RastreamentoMotorista.tsx (protegida)
- `/rastreamento/:id` [tela] → src/pages/RastreamentoRealTime.tsx (protegida)
- `/rastrear` [tela] → src/pages/RastreamentoPublico.tsx
- `/rastreio` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/rate-limit` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/relatorio-pdf` [tela] → src/pages/RelatorioPDF.tsx (protegida)
- `/relatorios` [tela] → src/pages/Relatorios.tsx (protegida)
- `/relatorios-pdf` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/reset-password` [tela] → src/pages/ResetPassword.tsx
- `/rotas-transportadoras` [tela] → src/pages/RotasTransportadoras.tsx (protegida)
- `/seguranca` [tela] → src/pages/Seguranca.tsx (protegida)
- `/sla-dashboard` [tela] → src/pages/SLADashboard.tsx (protegida)
- `/tracking` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/transportadoras` [tela] → src/pages/Transportadoras.tsx (protegida)
- `/usuarios` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/visao-geral` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/webhooks` [tela] → src/pages/GestaoWebhooks.tsx (protegida)

## Rotas HTTP de backend
- (nenhum)

## Vistas por id (menu/ViewRouter → arquivo)
- (nenhum)

## Edge functions
- `accuracy-meta-monitor` — tabelas: notifications, prediction_accuracy_settings; chamada por 0 arquivo(s) do front, por SQL/cron
- `accuracy-weekly-digest` — tabelas: notifications, prediction_accuracy_settings; chamada por 1 arquivo(s) do front, por SQL/cron
- `ai-logistics-assistant` — tabelas: entregas, feature_flags, ocorrencias, transportadoras; chamada por 2 arquivo(s) do front
- `bitrix24-integration` — tabelas: audit_logs, bitrix_sync_config, bitrix_sync_logs, business_rules_config, clientes, coletas, entregas; chamada por 3 arquivo(s) do front
- `carrier-gateway` — tabelas: feature_flags; chamada por 1 arquivo(s) do front
- `carrier-webhook-receiver` (verify_jwt=false) — tabelas: automation_audit_logs, entregas, freight_integration_mappings, ocorrencias, transportadoras, webhook_inbound_failures; chamada por 1 arquivo(s) do front
- `check-password-breach` — tabelas: -; chamada por 2 arquivo(s) do front
- `check-rate-limit` — tabelas: rate_limit_logs, security_events; chamada por 1 arquivo(s) do front
- `db-health-snapshot` — tabelas: db_health_snapshots; chamada por 0 arquivo(s) do front, por SQL/cron
- `db-health-weekly-report` — tabelas: db_slo_daily, profiles, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `db-regression-monitor` — tabelas: feature_flags, nexus_tactical_logs, notifications, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `evolution-whatsapp` (verify_jwt=false) — tabelas: audit_logs; chamada por 1 arquivo(s) do front
- `execute-protocol` — tabelas: -; chamada por 1 arquivo(s) do front
- `external-db-bridge` — tabelas: query_telemetry; chamada por 1 arquivo(s) do front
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
- `log-security-event` (verify_jwt=false) — tabelas: security_events; chamada por 2 arquivo(s) do front
- `melhor-envio-api` (verify_jwt=false) — tabelas: -; chamada por 3 arquivo(s) do front
- `new-device-alert` — tabelas: security_events; chamada por 1 arquivo(s) do front
- `nexus-auto-healing` — tabelas: audit_logs, coletas, entregas, system_integrity_logs; chamada por 1 arquivo(s) do front, por SQL/cron
- `nexus-webhook-receiver` (verify_jwt=false) — tabelas: cotacoes_multicanal, freight_integration_mappings, idempotency_keys, transportadoras, webhook_inbound_failures; chamada por 1 arquivo(s) do front
- `normalize-freight-response` — tabelas: cotacoes_multicanal, prediction_accuracy_settings, transportadoras, user_notification_preferences; chamada por 3 arquivo(s) do front
- `notify-client-status` — tabelas: audit_logs, entregas, feature_flags; chamada por 0 arquivo(s) do front, por SQL/cron
- `ocr-receipt-processor` — tabelas: delivery_receipt_audit; chamada por 1 arquivo(s) do front
- `predict-delays` — tabelas: ai_delay_predictions, coletas, delay_predictions_history, entregas, feature_flags, ocorrencias, prediction_accuracy_settings, user_notification_preferences; chamada por 2 arquivo(s) do front, por SQL/cron
- `predict-delays-scheduled` (verify_jwt=false) — tabelas: delay_predictions_history, feature_flags, notifications, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `push-send` — tabelas: push_subscriptions; chamada por 1 arquivo(s) do front
- `resend-email` (verify_jwt=false) — tabelas: -; chamada por 2 arquivo(s) do front
- `rodonaves-api` — tabelas: codigos_rastreio, entregas, ocorrencias, rte_city_ids, rte_gateway_health; chamada por 5 arquivo(s) do front, por SQL/cron
- `rodonaves-webhook` (verify_jwt=false) — tabelas: entregas, ocorrencias, webhook_events_processed; chamada por 0 arquivo(s) do front
- `scheduled-reports` — tabelas: coletas, entregas, scheduled_reports; chamada por 1 arquivo(s) do front, por SQL/cron
- `secure-store` — tabelas: -; chamada por 1 arquivo(s) do front
- `send-cotacao-email` — tabelas: -; chamada por 1 arquivo(s) do front
- `send-password-reset` — tabelas: password_reset_requests, user_roles; chamada por 2 arquivo(s) do front
- `smart-carrier-selection` — tabelas: entregas, freight_decisions, freight_selection_rules, tabelas_frete; chamada por 2 arquivo(s) do front
- `sync-risk-zones` — tabelas: entregas, feature_flags, risk_zones; chamada por 0 arquivo(s) do front, por SQL/cron
- `validate-login` — tabelas: geo_access_rules, geo_blocked_attempts, ip_access_rules, login_attempts; chamada por 1 arquivo(s) do front
- `webhook-status` (verify_jwt=false) — tabelas: audit_logs, client_webhooks, webhook_deliveries; chamada por 1 arquivo(s) do front, por SQL/cron
- `whatsapp-notification` — tabelas: audit_logs, coletas, entregas; chamada por 1 arquivo(s) do front

## Cron jobs (pg_cron / vercel)
- `accuracy-meta-monitor-daily` 15 8 * * * → edge accuracy-meta-monitor (20260901000000_cron_jobs_canonical.sql)
- `accuracy-weekly-digest-monday` 0 9 * * 1 → edge accuracy-weekly-digest (20260901000000_cron_jobs_canonical.sql)
- `auto-revert-ineffective-indexes-daily` 30 4 * * * (20260901000000_cron_jobs_canonical.sql)
- `check-health-score-regression-hourly` 15 * * * * (20260901000000_cron_jobs_canonical.sql)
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
- `rte-gateway-health-check` */15 * * * * → edge rodonaves-api (20260901000000_cron_jobs_canonical.sql)
- `rte-gateway-health-purge` 20 3 * * * (20260901000000_cron_jobs_canonical.sql)
- `rte-slo-daily-rollup` 20 0 * * * (20260901000000_cron_jobs_canonical.sql)
- `scheduled-reports-run-due` 7-57/10 * * * * → edge scheduled-reports (20261202160000_cron_relatorios_agendados.sql)
- `snapshot-query-baseline-daily` 30 4 * * * (20260901000000_cron_jobs_canonical.sql)
- `system-heartbeat-1m` * * * * * (20260901000000_cron_jobs_canonical.sql)
- `system-heartbeat-probe-5m` 2-57/5 * * * * → edge health-probe (20261202210000_cron_health_probe.sql)

## Integrações externas
- SDKs: Sentry, Supabase, Upstash, react-query, zod
- hosts mais citados: api.resend.com, viacep.com.br, wa.me, api.ipify.org, generativelanguage.googleapis.com, loggi-flow-v2.vercel.app, rest.lalamove.com, s3.amazonaws.com, api.openai.com, api.pwnedpasswords.com, basemaps.cartocdn.com, bitrix24.com, brasilapi.com.br, customer-apigateway.rte.com.br, dne-apigateway.rte.com.br
- webhooks recebidos: carrier-webhook-receiver, evolution-whatsapp, health, health-check, health-probe, lalamove-webhook, log-security-event, melhor-envio-api, nexus-webhook-receiver, predict-delays-scheduled, resend-email, rodonaves-webhook, webhook-status
- env de integração (só nomes): BITRIX24_WEBHOOK_URL, EVOLUTION_ALLOWED_INSTANCES, EVOLUTION_API_KEY, EVOLUTION_API_URL, EVOLUTION_INSTANCE_NAME, GOOGLE_API_KEY, INTERNAL_FN_SECRET, LALAMOVE_API_KEY, LALAMOVE_API_SECRET, MELHOR_ENVIO_TOKEN, OPENAI_API_KEY, OPENWEATHER_API_KEY, RESEND_API_KEY, SECURITY_SLACK_WEBHOOK_URL, UPSTASH_REDIS_REST_TOKEN, UPSTASH_REDIS_REST_URL, VITE_SENTRY_DSN

## Permissões / papéis
- papéis no código: service_role (10), user (6), admin (5), system (3), assistant (2), authenticated (2)
- enums de papel: app_role: admin|user
- guards: src/components/auth/ProtectedRoute.tsx · rotas protegidas: 67 · públicas: /*, /auth, /coleta/:id, /entrega/:id, /envio/:id, /ocorrencia/:id, /rastrear, /reset-password
- feature flags: FEATURE_FLAGS_QUERY_KEY

## Alertas (baseline.json → alertas)
- rotas_sem_arquivo: 0
- componentes_ambiguos: 0
- menu_sem_destino: 10 — ex.: Atrasados -> atrasado, Buscar -> __busca__, Com exceção -> excecao
- edges_orfas: 1 — ex.: ingest-biosync
- edges_chamadas_sem_pasta: 0
- tabelas_sem_rls: 0
- tabelas_rls_indeterminado: 12 — ex.: audit_logs_y2026m01, audit_logs_y2026m02, audit_logs_y2026m03
- tabelas_usadas_sem_definicao: 0
- tabelas_com_drift_migration_vs_types: 3 — ex.: business_rules_config, feature_flags, freight_integration_mappings
- rpcs_sem_definicao: 0
- componentes_orfaos: 1 — ex.: src/components/ui/toast.tsx
- componentes_com_nome_duplicado: 7 — ex.: ConfirmProvider, FormFields, InlineConfirm
- scripts_orfaos: 0
- env_usadas_nao_declaradas: 2 — ex.: MODE, NODE_ENV
- ciclos_de_import: 2
- possiveis_segredos_no_codigo: 2 — ex.: tests/security/integrations-access.spec.ts:12, tests/security/rls-access.spec.ts:13

## Grafo de código (graphify)
- 15167 nós · 36157 arestas · 1187 comunidades · grafo do commit `a70ae08c`
- comunidades maiores: lucide-react (327), cn (308), react (263), button.tsx (250), App.tsx (239), ref_node_fs (219), vitest (199), client.ts (194), ref_node_url (172), getCorsHeaders (169), Envios.tsx (165), db-observability/index.ts (165)
- símbolos mais chamados: cn() (src/lib/utils.ts), useAuth() (src/hooks/auth/useAuth.tsx), assertGravou() (src/lib/conflitoVersao.ts), apiGet() (supabase/functions/rodonaves-api/index.ts), makeQueryClient() (src/test/renderWithQuery.tsx), q() (scripts/supabase_snapshot/snapshot.py), .write() (scripts/regras_negocio/test_generate.py), withFallback() (supabase/functions/rodonaves-api/fallback.ts), useConfirm() (src/components/common/ConfirmProvider.tsx), .publish() (scripts/regras_negocio/test_publish.py), .git() (scripts/regras_negocio/test_publish.py), .remote() (scripts/regras_negocio/test_publish.py)
- consulta local: `graphify query "<pergunta>"`, `graphify path "<A>" "<B>"`, `graphify explain "<X>"`

## Hotspots (arquivos mais alterados, 90 dias)
- docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md (104)
- docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md (28)
- docs/audit/2026-12-05_auditoria_exaustiva/B_fichas_pendencias.md (28)
- AGENTS.md (18)
- supabase/functions/rodonaves-api/index.ts (16)
- src/App.tsx (15)
- src/components/layout/AppSidebar.tsx (14)
- src/hooks/common/useNavigationHistory.tsx (14)
- src/pages/Transportadoras.tsx (14)
- src/pages/Coletas.tsx (13)
- src/pages/CentralRastreamento.tsx (12)
- src/pages/Clientes.tsx (12)
- src/pages/Envios.tsx (12)
- src/pages/Ocorrencias.tsx (12)
- src/components/layout/MobileBottomNav.tsx (11)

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
- `AGENTS.md` — AGENTS.md — Loggi Flow V2 (168 linhas)
- `CHANGELOG.md` — Changelog (118 linhas)
- `CLAUDE.md` (2 linhas)
- `CONTRIBUTING.md` — Contribuindo para o Loggi-Flow (42 linhas)
- `DOCUMENTATION.md` — 📋 Documentação Técnica - Loggi-Flow (781 linhas)
- `ESTADO_ATUAL.md` — ESTADO ATUAL DO SISTEMA — LogiFlow / loggi-flow-v2 (539 linhas)
- `ESTADO_ATUAL_EVIDENCIAS.md` — EVIDÊNCIAS — Auditoria de Estado do LogiFlow (604 linhas)
- `README.md` — 🚚 Loggi-Flow (120 linhas)
- `TEMPLATE_STRUCTURE.md` — 🚀 Template de Estrutura - Guia de Setup (1466 linhas)
- `docs/ANALISE_API_RODONAVES.md` — ANÁLISE TÉCNICA DEFINITIVA — API RODONAVES TRANSPORTES (229 linhas)
- `docs/ARCHITECTURE.md` — 🏗️ Arquitetura do Loggi-Flow (187 linhas)
- `docs/ARCHITECTURE_C4.md` — C4 Architecture Model - LogiFlow (69 linhas)
- `docs/ARQUITETURA-ECOSSISTEMA-PROMO.md` — Ecossistema Promo Brindes — quem faz o quê e como o dado anda (125 linhas)
- `docs/AUDITORIA_BACKEND_SENIOR_2026.md` — 🔍 Auditoria Sênior de Back-End — Loggi-Flow (270 linhas)
- `docs/AUTOMACAO_LOCAL.md` — Automação local — Loggi_Flow_V2 (162 linhas)
- `docs/COMO_ADICIONAR_TRANSPORTADORA.md` — Como adicionar uma transportadora nova (51 linhas)
- `docs/DISASTER_RECOVERY.md` — Disaster Recovery Runbook (18 linhas)
- `docs/ER_DIAGRAM.md` — Entity Relationship Diagram - LogiFlow (61 linhas)
- `docs/FONTE-DE-DADOS-CADASTROS.md` — Fonte única de dados: cadastros de clientes, fornecedores, transportadoras e colaboradores (90 linhas)
- `docs/FONTE-DE-DADOS-PRODUTOS-E-CADASTROS.md` (0 linhas)
- `docs/HOOKS_COMPONENTS_API.md` — Documentação de Hooks e Componentes Reutilizáveis (643 linhas)
- `docs/INCIDENT_PLAYBOOK.md` — 🛠️ LogiFlow Incident Playbook (44 linhas)
- `docs/INCIDENT_RESPONSE.md` — 🚑 Plano de Resposta a Incidentes (IRP) (27 linhas)
- `docs/INTEGRACAO_CONFIG.md` — Configuração de Integrações - Loggi Flow (211 linhas)
- `docs/INVENTARIO_FUNCIONALIDADES.md` — 🛡️ INVENTÁRIO DE FUNCIONALIDADES LOGIFLOW — 10/10 (135 linhas)
- `docs/LGPD_COMPLIANCE.md` — 🛡️ LGPD COMPLIANCE & PRIVACY POLICY (49 linhas)
- `docs/LINHA_DE_BASE_NAVEGACAO.md` — Linha de base de navegacao (45 linhas)
- `docs/MELHORIAS.md` — Histórico — "Melhorias implementadas" (documento revisado em 2026-12-02) (72 linhas)
- `docs/METRICAS_NAVEGACAO.md` — Métricas de navegação — os seis indicadores (etapa 195) (104 linhas)
- `docs/MIGRATION-GUIDE.md` — 🚀 Guia de Migração Mock → Produção (152 linhas)
- `docs/ONBOARDING.md` — Onboarding do Desenvolvedor (LogiFlow 10/10) (18 linhas)
- `docs/PERFEICAO_10_10.md` — CERTIFICADO DE PERFEIÇÃO 10/10 — LOGIFLOW (54 linhas)
- `docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md` — Plano Braspress + Multitransportadora — 200 etapas (460 linhas)
- `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md` — Plano Front‑End Sênior + Contratos de API — 190 etapas (496 linhas)
- `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md` — Plano Google Maps Platform — 150 etapas (1380 linhas)
- `docs/PLANO_MELHORIAS_2026.md` — 📋 PLANO EXAUSTIVO DE MELHORIAS — LogiFlow 2026 (142 linhas)
- `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md` — Plano Transportadoras — 200 etapas (Rodonaves a fundo + multitransportadora) (2209 linhas)
- `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md` — Plano de UX de navegação — 200 etapas (1539 linhas)
- `docs/POSTMORTEM_TEMPLATE.md` — 📓 Post-Mortem de Incidentes (31 linhas)
- `docs/README-CRUD.md` — 📚 Documentação CRUD - Loggi-Flow (131 linhas)
- `docs/RELATORIO_PERFEICAO_FINAL.md` — 🏆 RELATÓRIO DE PERFEIÇÃO 10/10 — LogiFlow (49 linhas)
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
- `docs/prod-readiness.md` — Prod Readiness — Loggi_Flow_V2 (89 linhas)
- subpastas de docs/: docs/pendencias (171), docs/audit (79), docs/adr (22), docs/qa (15), docs/agentes (8), docs/contexto (2), docs/data (1), docs/seguranca (1)
- CHANGELOG topo: [1.1.0] - 2026-09-02

## Últimos commits
- 2026-12-11 `a70ae08` fix(rodonaves): bloqueia CityId 99999 e usa o cache rte_city_ids na cotacao (etapa 042) (#973)
- 2026-12-11 `9bcee80` fix(contratos): fecha etapas 017 e 146 do plano frontend/contratos (#971)
- 2026-12-11 `ef12f57` chore(db): sincronizar artefatos com o banco [auto] (#944)
- 2026-12-11 `0140d2f` fix(seguranca): remove placeholders de segredo do .env.example e reconcilia etapas 001-010 do plano frontend/contratos (
- 2026-12-11 `ebf3b8a` fix(navegacao): fecha etapas 045-047 do plano UX (breadcrumb x sidebar) (#969)
- 2026-12-11 `339d70e` docs(ux-plano): marca etapas 055-057 (PageHeader lotes 2-3) como concluidas (#968)
- 2026-12-11 `4d6d5d7` feat(carriers): adaptador Braspress via genericRestCarrierAdapter (#967)
- 2026-12-11 `b019851` fix(infra): aplicar-migration grava version sem extensao .sql (#966)
- 2026-12-11 `a8b8025` chore(navegacao): remover SearchCommand orfao (etapa 131) (#964)
- 2026-12-11 `c9f6453` docs(melhorias2026): marcar 3.5 relatorios agendados como resolvido (#965)
- 2026-12-11 `3db4a58` docs(transportadoras): registrar decisao de prioridade Braspress no plano (#963)
- 2026-12-11 `27e5a55` feat(transportadoras): adaptador generico para transportadora REST simples (#962)
- 2026-12-11 `34d5874` fix(cron): predict-delays-every-30min autentica com service_role_key nos dois headers (#961)
- 2026-12-11 `f028b98` fix(i18n): corrige mojibake (acentos/travessoes perdidos) em comentarios, UI e docs (#960)
- 2026-12-11 `4366444` feat(ux): PageHeader lote 2 e fim das paginas fora do shell (etapas 011/056/057) (#959)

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
