# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 271.1 MB |
| schema public | 232.0 MB |
| schema internal | 2.8 MB |
| schema audit_tmp | 2.1 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.audit_logs_y2026m12 | ~70k | 120.4 MB | 57.9 MB | 62.4 MB | ~70 | ~100 | ~450 | 2026-12-15 |
| public.telemetry_logs | ~46.8k | 31.4 MB | 26.0 MB | 5.3 MB | 2 | ~710 | ~290 | 2026-12-14 |
| public.audit_logs_y2026m08 | ~3.7k | 14.5 MB | 2.9 MB | 11.5 MB | 0 | ~60 | ~3.7k | 2026-08-31 |
| public.rate_limit_logs | ~11.3k | 11.3 MB | 3.3 MB | 7.9 MB | 0 | ~70 | ~192.1k | 2026-12-16 |
| public.audit_logs_y2026m11 | ~7.3k | 10.7 MB | 4.6 MB | 6.0 MB | 9 | ~80 | ~410 | 2026-11-29 |
| public.rte_gateway_health | ~22.2k | 7.4 MB | 3.3 MB | 4.1 MB | ~3.1k | ~690 | ~21.7k | 2026-12-12 |
| public.audit_logs_y2026m09 | ~5.6k | 7.4 MB | 3.5 MB | 3.8 MB | 0 | ~70 | ~180 | 2026-09-26 |
| public.notifications | ~11k | 6.8 MB | 3.7 MB | 3.0 MB | 0 | ~230 | ~10.1k | 2026-12-13 |
| public.audit_logs_y2026m10 | ~4.7k | 5.9 MB | 2.9 MB | 2.9 MB | 0 | ~70 | ~350 | 2026-10-25 |
| public.security_events | ~14.8k | 5.9 MB | 3.3 MB | 2.5 MB | 0 | ~40 | ~5.6k | 2026-12-06 |
| internal.query_baseline | ~4.5k | 2.8 MB | 2.2 MB | 560.0 KB | ~500 | ~30 | ~14.3k | 2026-12-06 |
| public.audit_logs_y2026m07 | 2 | 1.6 MB | 8.0 KB | 1.5 MB | 0 | ~110 | ~1k | 2026-08-31 |
| audit_tmp.manifest | ~6.8k | 1.3 MB | 1.3 MB | 0 B | ~200 | ~60 |  | 2026-08-31 |
| public.db_health_snapshots | ~710 | 552.0 KB | 408.0 KB | 104.0 KB | 0 | ~1.3k | ~3.3k | 2026-12-16 |
| public.contract_test_logs | ~1.1k | 464.0 KB | 336.0 KB | 88.0 KB | ~270 | ~540 | ~140 | 2026-12-09 |
| audit_tmp.load_log | ~3.1k | 440.0 KB | 400.0 KB | 0 B | 0 | ~450 |  | 2026-11-23 |
| public.rte_slo_daily_snapshots | ~1.1k | 400.0 KB | 160.0 KB | 208.0 KB | ~50 | ~470 | ~3.3k |  |
| public.nexus_tactical_logs | ~270 | 376.0 KB | 232.0 KB | 112.0 KB | 3 | ~2.3k | 3 |  |
| public.entregas | 0 | 328.0 KB | 0 B | 304.0 KB | 0 | ~321.8k | ~1.7k | 2026-12-15 |
| public.coletas | 0 | 208.0 KB | 8.0 KB | 176.0 KB | ~40 | ~247k | ~1.1k | 2026-11-19 |
| audit_tmp.seed_backup | 0 | 176.0 KB | 24.0 KB | 16.0 KB | 0 | 6 | ~30 |  |
| public.transportadoras | 5 | 136.0 KB | 16.0 KB | 80.0 KB | ~20 | ~51.1k | ~2.6k | 2026-08-31 |
| public.user_levels | 7 | 120.0 KB | 8.0 KB | 80.0 KB | ~30 | ~14.7k | ~70 | 2026-12-03 |
| public.cotacoes_multicanal | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 2 | ~2.5k | ~30 |  |
| public.login_attempts | ~10 | 112.0 KB | 8.0 KB | 96.0 KB | ~20 | ~200 | ~20 |  |
| public.audit_logs_y2027m01 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~120 | ~440 |  |
| public.audit_logs_y2027m02 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~120 | ~440 |  |
| public.audit_logs_y2027m03 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~120 | ~440 |  |
| public.audit_logs_y2027m04 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~120 | ~440 |  |
| public.audit_logs_y2027m05 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~120 | ~440 |  |
| public.audit_logs_y2027m06 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~120 | ~440 |  |
| public.audit_logs_y2027m07 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~100 | ~440 |  |
| public.cotacoes_frete | 0 | 104.0 KB | 8.0 KB | 88.0 KB | ~30 | ~80 | ~130 |  |
| public.db_health_score_history | ~110 | 104.0 KB | 40.0 KB | 32.0 KB | 0 | ~470 | ~8.3k |  |
| public.bio_sync_telemetry | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 3 | ~60 | ~4.2k |  |
| public.geo_blocking_rules | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 4 | ~70 | ~10 |  |
| public.ocorrencias | 0 | 96.0 KB | 8.0 KB | 80.0 KB | ~30 | ~5.7k | 1 |  |
| public.logistica_reversa | 1 | 88.0 KB | 8.0 KB | 72.0 KB | 1 | ~100 | ~140 |  |
| public.user_roles | 9 | 88.0 KB | 8.0 KB | 48.0 KB | ~10 | ~375.2k | ~28.5k | 2026-11-18 |
| public.conciliacoes | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 8 | ~60 | 8 |  |
| public.db_slo_daily | ~100 | 80.0 KB | 16.0 KB | 32.0 KB | 2 | ~530 | ~490 |  |
| public.feature_flags | ~20 | 80.0 KB | 16.0 KB | 32.0 KB | 5 | ~21.3k | ~7.4k |  |
| public.fornecedores | 0 | 80.0 KB | 8.0 KB | 48.0 KB | ~10 | ~90 | ~1.2k | 2026-08-31 |
| public.known_devices | 6 | 80.0 KB | 8.0 KB | 64.0 KB | ~20 | ~22.4k | ~120 |  |
| public.password_reset_requests | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~50 | 8 |  |
| public.profiles | 7 | 80.0 KB | 8.0 KB | 32.0 KB | ~20 | ~5k | ~33.8k | 2026-11-18 |
| public.rule_execution_logs | 0 | 80.0 KB | 16.0 KB | 32.0 KB | ~20 | ~50 | ~10 |  |
| public.tabelas_frete | ~50 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~2.5k | ~130 |  |
| public.geo_access_rules | 1 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~100 | 1 |  |
| public.reward_purchases | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 2 | ~60 | 0 |  |
| public.rte_city_ids | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | 8 | 3 |  |
| public.clientes | 0 | 64.0 KB | 8.0 KB | 32.0 KB | ~10 | ~2k | ~2.4k | 2026-08-31 |
| public.system_heartbeat | 5 | 64.0 KB | 8.0 KB | 16.0 KB | ~20 | ~138.9k | ~19.2k | 2026-12-03 |
| public.transportadora_rotas | 0 | 64.0 KB | 0 B | 56.0 KB | 0 | ~100 | ~60 |  |
| public.user_panel_preferences | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~10 | ~5.7k |  |
| public.codigos_rastreio | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 0 | 6 | ~30 |  |
| public.delay_predictions_history | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~530 | ~590 |  |
| public.role_permissions | ~30 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~60 | ~30 |  |
| audit_tmp.sql | 0 | 48.0 KB | 8.0 KB | 16.0 KB | 0 | 5 | ~10 |  |
| public.achievements | 6 | 48.0 KB | 8.0 KB | 32.0 KB | ~30 | ~10.5k | ~30 |  |
| public.alertas_custo | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~50 | ~70 |  |
| public.business_rules | 7 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~5.3k | ~10 |  |
| public.business_rules_config | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 8 | ~90 | ~40 |  |
| public.conciliacao_itens_importados | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~60 | ~20 |  |
| public.envios_transportadora | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | 8 | 0 |  |
| public.error_events | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | 9 |  |
| public.fretes_internos | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~150 | 0 |  |
| public.geo_blocked_attempts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~160 | 2 |  |
| public.ip_access_rules | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~40 | ~60 |  |
| public.mitigation_actions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~40 | 8 |  |
| public.permissions | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | ~90 |  |
| public.scheduled_reports | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~1.9k | 5 |  |
| public.user_onboarding | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 4 | ~40 | ~9.8k |  |
| public.user_ranks | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~9.8k | ~100 |  |
| public.carrier_api_calls | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | 9 | 4 |  |
| public.comments | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 8 |  |
| public.eventos_rastreio_y202611 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202612 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202701 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202702 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202703 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202704 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202705 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202706 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202707 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202708 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202709 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202710 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202711 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.eventos_rastreio_y202712 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.freight_decisions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~70 |  |
| public.freight_integration_mappings | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.index_proposals | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~130 |  |
| public.itens_fatura | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | 9 | 0 |  |
| public.notificacoes_envio | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.rastreamento_alertas | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | ~60 |  |
| public.rastreamento_historico_y2026m01 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m02 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m03 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m04 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m05 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m06 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m07 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m08 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m09 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m10 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m11 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2026m12 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2027m01 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2027m02 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2027m03 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2027m04 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2027m05 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.rastreamento_historico_y2027m06 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.remediation_actions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~170 | 4 |  |
| public.user_notification_preferences | 0 | 40.0 KB | 8.0 KB | 32.0 KB | 0 | ~40 | ~9.5k |  |
| public.user_sessions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~150 | 0 |  |
| public.webauthn_credentials | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 8 |  |
| audit_tmp.cfg | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~20 | ~3.5k |  |
| audit_tmp.desativado | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 1 | 1 |  |
| audit_tmp.job_test | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 6 | ~20 |  |
| audit_tmp.req | ~60 | 32.0 KB | 8.0 KB | 16.0 KB | ~40 | ~440 | ~3.5k |  |
| public.ai_delay_predictions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | ~3.8k |  |
| public.app_config | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 2 | 2 |  |
| public.architecture_decisions | 2 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~40 | 3 |  |
| public.bio_sync_alert_rules | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~50 | 3 |  |
| public.carrier_rankings | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~110 | 0 |  |
| public.client_webhooks | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 4 | ~70 | 0 |  |
| public.coleta_itens | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 4 | 0 |  |
| public.delivery_receipt_audit | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | ~70 |  |
| public.entrega_itens | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 4 | 0 |  |
| public.faturas_transportadora | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 6 | 0 |  |
| public.freight_selection_rules | 3 | 32.0 KB | 8.0 KB | 16.0 KB | 3 | ~890 | 3 |  |
| public.fretes_sem_pedido | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 9 | 0 |  |
| public.kanban_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | ~70 |  |
| public.malha_cep | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 6 | 0 |  |
| public.outbox | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~10 | 0 |  |
| public.push_subscriptions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 8 |  |
| public.query_telemetry | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | 0 |  |
| public.reward_items | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~10.5k | 4 |  |
| public.risk_zones | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~600 | ~620 |  |
| public.unidades_transportadora | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 6 | 0 |  |
| public.user_achievements | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~9.8k |  |
| public.webauthn_challenges | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 8 |  |
| public.ai_chat_messages | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 1 |  |
| public.coletas_eventos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 6 | 0 |  |
| public.evento_inbox | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | 0 |  |
| public.evento_publicacao_falha | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 7 | 0 |  |
| public.freight_webhooks | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | ~60 |  |
| public.geo_blocking_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 8 |  |
| public.idempotency_keys | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 1 |  |
| public.notificacoes_custo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.organizations | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.outbox_entregas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 7 | 0 |  |
| public.prediction_accuracy_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~160 | ~10 |  |
| public.rte_slo_targets | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | ~220 |  |
| public.transportadora_credenciais_trilha | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.webhook_deliveries | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 0 |  |
| public.webhook_events_processed | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 0 |  |
| public.webhook_inbound_failures | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~20 |  |
| public.automation_audit_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~60 | 0 |  |
| public.evento_destinos | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 6 | 1 |  |
| public.performance_metrics | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~3.2k | 0 |  |
| public.sla_alerts | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~5.8k | 0 |  |
| public.system_integrity_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~60 | 0 |  |
| public.audit_logs | ~3.7k | 0 B | 0 B | 0 B | 0 | 0 | 0 |  |
| public.eventos_rastreio | 0 | 0 B | 0 B | 0 B | 0 | 0 | 0 |  |
| public.rastreamento_historico | 0 | 0 B | 0 B | 0 B | 0 | 0 | 0 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| audit_logs_y2026m07_new_data_idx | public.audit_logs_y2026m07 | 904.0 KB |
| audit_logs_y2026m07_record_id_created_at_idx | public.audit_logs_y2026m07 | 96.0 KB |
| audit_logs_y2026m07_record_id_table_name_created_at_idx | public.audit_logs_y2026m07 | 128.0 KB |
| audit_logs_y2026m08_changed_fields_idx | public.audit_logs_y2026m08 | 264.0 KB |
| audit_logs_y2026m08_new_data_idx | public.audit_logs_y2026m08 | 6.7 MB |
| audit_logs_y2026m08_old_data_idx | public.audit_logs_y2026m08 | 792.0 KB |
| audit_logs_y2026m08_record_id_created_at_idx | public.audit_logs_y2026m08 | 984.0 KB |
| audit_logs_y2026m08_record_id_table_name_created_at_idx | public.audit_logs_y2026m08 | 1.2 MB |
| audit_logs_y2026m09_new_data_idx | public.audit_logs_y2026m09 | 1.2 MB |
| audit_logs_y2026m09_old_data_idx | public.audit_logs_y2026m09 | 584.0 KB |
| audit_logs_y2026m09_record_id_created_at_idx | public.audit_logs_y2026m09 | 528.0 KB |
| audit_logs_y2026m09_record_id_table_name_created_at_idx | public.audit_logs_y2026m09 | 608.0 KB |
| audit_logs_y2026m10_new_data_idx | public.audit_logs_y2026m10 | 1.1 MB |
| audit_logs_y2026m10_record_id_created_at_idx | public.audit_logs_y2026m10 | 472.0 KB |
| audit_logs_y2026m10_record_id_table_name_created_at_idx | public.audit_logs_y2026m10 | 536.0 KB |
| audit_logs_y2026m11_changed_fields_idx | public.audit_logs_y2026m11 | 72.0 KB |
| audit_logs_y2026m11_new_data_idx | public.audit_logs_y2026m11 | 2.0 MB |
| audit_logs_y2026m11_old_data_idx | public.audit_logs_y2026m11 | 1.0 MB |
| audit_logs_y2026m11_record_id_created_at_idx | public.audit_logs_y2026m11 | 608.0 KB |
| audit_logs_y2026m11_record_id_table_name_created_at_idx | public.audit_logs_y2026m11 | 840.0 KB |
| audit_logs_y2026m12_changed_fields_idx | public.audit_logs_y2026m12 | 216.0 KB |
| audit_logs_y2026m12_new_data_idx | public.audit_logs_y2026m12 | 28.1 MB |
| audit_logs_y2026m12_old_data_idx | public.audit_logs_y2026m12 | 2.7 MB |
| audit_logs_y2026m12_record_id_created_at_idx | public.audit_logs_y2026m12 | 6.2 MB |
| audit_logs_y2026m12_record_id_table_name_created_at_idx | public.audit_logs_y2026m12 | 8.0 MB |
| audit_logs_y2026m12_user_id_created_at_idx | public.audit_logs_y2026m12 | 4.7 MB |
| gin_notifications_metadata | public.notifications | 256.0 KB |
| idx_notifications_db_regression_recente | public.notifications | 272.0 KB |
| idx_notifications_unread | public.notifications | 96.0 KB |
| idx_notifications_user_read | public.notifications | 544.0 KB |
| idx_notifications_user_unread_created | public.notifications | 448.0 KB |


## Storage

_nenhum_


## Auth (agregados)

| métrica | valor |
|---|---|
| usuários (~) | 7 |
| confirmados (~) | 7 |
| criados últimos 30d (~) | 4 |

| provider | usuários (~) |
|---|---|
| email | 6 |
| google | 1 |


## Consultas mais custosas (pg_stat_statements, desde o último reset)
| role | chamadas (~) | total ms (~) | média ms | query |
|---|---|---|---|---|
| postgres | ~28k | ~2.5M | 88.72 | `SELECT public.refresh_dashboard_views()` |
| service_role | ~10k | ~2M | 200.76 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM "public"."get_query_regressions_fast"() pgrst_call) SELECT $3::bigint AS total_result_set, pg_catalog.count(_postgrest_t) AS page_total, coalesce(json_agg(_postgrest_t), $` |
| postgres | ~34.3k | ~1.1M | 31.95 | `SELECT net.http_post( url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=$1) \|\| $2, headers := json_build_object( $3,$4, $5,(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=$6), $7,$8` |
| authenticated | ~45.8k | ~829.1k | 18.08 | `WITH pgrst_source AS (INSERT INTO "public"."telemetry_logs"("category", "device_info", "message", "metadata", "severity", "url", "user_id") SELECT "pgrst_body"."category", "pgrst_body"."device_info", "pgrst_body"."messag` |
| postgres | ~135.7k | ~639.5k | 4.71 | `SELECT public.record_heartbeat()` |
| postgres | ~170 | ~513.5k | 3020.43 | `with page as ( select c.oid, c.relname, c.relrowsecurity, c.relforcerowsecurity, c.relreplident, nc.nspname as schema, -- Computed once here so the final select can reference it for both the -- raw byte count and pg_size` |
| service_role | ~3.3k | ~459.5k | 140.14 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "sql", "max_rows" FROM json_to_record(pgrst_payload.json_data) AS _("sql" text, "max_rows" integer) LIMIT ` |
| service_role | ~6k | ~451.6k | 75.33 | `WITH pgrst_source AS (INSERT INTO "public"."notifications"("action_url", "message", "metadata", "title", "type", "user_id") SELECT "pgrst_body"."action_url", "pgrst_body"."message", "pgrst_body"."metadata", "pgrst_body".` |
| service_role | ~47.9k | ~395.9k | 8.27 | `WITH pgrst_source AS (INSERT INTO "public"."rate_limit_logs"("blocked", "endpoint", "ip_address", "request_count", "window_start") SELECT "pgrst_body"."blocked", "pgrst_body"."endpoint", "pgrst_body"."ip_address", "pgrst` |
| authenticated | ~16.2k | ~326.4k | 20.18 | `WITH pgrst_source AS (INSERT INTO "public"."security_events"("description", "event_type", "ip_address", "metadata", "severity", "user_id") SELECT "pgrst_body"."description", "pgrst_body"."event_type", "pgrst_body"."ip_ad` |
| service_role | ~10.1k | ~239.1k | 23.75 | `WITH pgrst_source AS (INSERT INTO "public"."rte_gateway_health"("checked_at", "error_message", "gateway", "http_status", "latency_ms", "online") SELECT "pgrst_body"."checked_at", "pgrst_body"."error_message", "pgrst_body` |
| postgres | ~430 | ~229.2k | 534.24 | `SELECT audit_tmp.delta_pull()` |
| postgres | ~38.6k | ~225.3k | 5.84 | `WITH rows AS ( SELECT id FROM net.http_request_queue ORDER BY id LIMIT $1 ) DELETE FROM net.http_request_queue q USING rows WHERE q.id = rows.id RETURNING q.id, q.method, q.url, timeout_milliseconds, array(select key \|\| ` |
| authenticator | ~490 | ~216.6k | 445.76 | `SELECT name FROM pg_timezone_names` |
| postgres | ~310 | ~172.1k | 553.29 | `SELECT e.name, n.nspname AS schema, e.default_version, x.extversion AS installed_version, e.comment, ev.schema AS default_version_schema FROM pg_available_extensions e LEFT JOIN pg_extension x ON e.name = x.extname LEFT ` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 11 |
| pgbouncer | idle | 2 |
| postgres | active | 1 |
| postgres | idle | 1 |
| supabase_admin | active | 1 |
| supabase_admin | idle | 8 |
| supabase_admin |  | 1 |
| supabase_auth_admin | idle | 1 |
| supabase_storage_admin | idle | 1 |
