# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 141.9 MB |
| schema public | 108.8 MB |
| schema internal | 2.8 MB |
| schema audit_tmp | 2.1 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.audit_logs_y2026m12 | ~16.7k | 26.5 MB | 12.2 MB | 14.3 MB | ~20 | ~100 | ~400 | 2026-12-06 |
| public.audit_logs_y2026m08 | ~3.7k | 14.5 MB | 2.9 MB | 11.5 MB | 0 | ~60 | ~3.7k | 2026-08-31 |
| public.rate_limit_logs | ~7k | 11.3 MB | 3.3 MB | 7.9 MB | ~220 | ~70 | ~130.9k | 2026-12-05 |
| public.audit_logs_y2026m11 | ~7.3k | 10.7 MB | 4.6 MB | 6.0 MB | 9 | ~80 | ~400 | 2026-11-29 |
| public.rte_gateway_health | ~23.1k | 7.4 MB | 3.3 MB | 4.1 MB | 0 | ~640 | ~21.7k | 2026-12-06 |
| public.audit_logs_y2026m09 | ~5.6k | 7.4 MB | 3.5 MB | 3.8 MB | 0 | ~70 | ~170 | 2026-09-26 |
| public.notifications | ~11.9k | 6.7 MB | 3.7 MB | 3.0 MB | 0 | ~220 | ~1.9k | 2026-12-06 |
| public.audit_logs_y2026m10 | ~4.7k | 5.9 MB | 2.9 MB | 2.9 MB | 0 | ~70 | ~340 | 2026-10-25 |
| public.telemetry_logs | ~5.8k | 4.8 MB | 4.0 MB | 792.0 KB | 2 | ~710 | ~260 | 2026-12-06 |
| public.security_events | ~11.6k | 4.7 MB | 2.6 MB | 2.1 MB | 0 | ~40 | ~4k | 2026-12-05 |
| internal.query_baseline | ~4.5k | 2.8 MB | 2.2 MB | 560.0 KB | 0 | ~30 | ~13.3k | 2026-12-06 |
| public.audit_logs_y2026m07 | 2 | 1.6 MB | 8.0 KB | 1.5 MB | 0 | ~100 | ~1k | 2026-08-31 |
| audit_tmp.manifest | ~6.8k | 1.3 MB | 1.3 MB | 0 B | ~200 | ~60 |  | 2026-08-31 |
| public.db_health_snapshots | ~710 | 552.0 KB | 408.0 KB | 104.0 KB | ~190 | ~1.2k | ~3k | 2026-11-28 |
| public.contract_test_logs | ~1.5k | 464.0 KB | 336.0 KB | 88.0 KB | ~260 | ~470 | ~130 | 2026-11-20 |
| audit_tmp.load_log | ~3.1k | 408.0 KB | 368.0 KB | 0 B | 0 | ~420 |  | 2026-11-23 |
| public.rte_slo_daily_snapshots | ~980 | 376.0 KB | 152.0 KB | 192.0 KB | ~40 | ~430 | ~3.2k |  |
| public.nexus_tactical_logs | ~210 | 336.0 KB | 208.0 KB | 96.0 KB | 2 | ~730 | 0 |  |
| public.coletas | 0 | 184.0 KB | 8.0 KB | 152.0 KB | ~40 | ~177k | ~1.1k | 2026-11-19 |
| audit_tmp.seed_backup | 0 | 176.0 KB | 24.0 KB | 16.0 KB | 0 | 6 | ~30 |  |
| public.entregas | 0 | 176.0 KB | 8.0 KB | 144.0 KB | ~20 | ~242.9k | ~1.7k | 2026-11-19 |
| public.user_levels | 7 | 120.0 KB | 8.0 KB | 80.0 KB | ~20 | ~2.7k | ~60 | 2026-12-03 |
| public.cotacoes_multicanal | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 2 | ~880 | 2 |  |
| public.login_attempts | 0 | 112.0 KB | 8.0 KB | 96.0 KB | ~20 | ~180 | 8 |  |
| public.audit_logs_y2027m01 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~100 | ~400 |  |
| public.audit_logs_y2027m02 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~100 | ~400 |  |
| public.audit_logs_y2027m03 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~100 | ~400 |  |
| public.audit_logs_y2027m04 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~100 | ~400 |  |
| public.audit_logs_y2027m05 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~100 | ~400 |  |
| public.audit_logs_y2027m06 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~110 | ~400 |  |
| public.audit_logs_y2027m07 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~90 | ~400 |  |
| public.db_health_score_history | ~110 | 104.0 KB | 40.0 KB | 32.0 KB | 0 | ~430 | ~7.5k |  |
| public.transportadoras | 5 | 104.0 KB | 16.0 KB | 48.0 KB | 8 | ~32.5k | ~2.6k | 2026-08-31 |
| public.geo_blocking_rules | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~50 | 8 |  |
| public.ocorrencias | 0 | 96.0 KB | 8.0 KB | 80.0 KB | ~30 | ~2.9k | 1 |  |
| public.logistica_reversa | 1 | 88.0 KB | 8.0 KB | 72.0 KB | 1 | ~100 | ~140 |  |
| public.user_roles | 9 | 88.0 KB | 8.0 KB | 48.0 KB | ~10 | ~17.9k | ~2.1k | 2026-11-18 |
| public.conciliacoes | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 8 | ~50 | 7 |  |
| public.cotacoes_frete | 0 | 80.0 KB | 8.0 KB | 64.0 KB | ~30 | ~70 | ~130 |  |
| public.db_slo_daily | ~100 | 80.0 KB | 16.0 KB | 32.0 KB | 0 | ~490 | ~450 |  |
| public.fornecedores | 0 | 80.0 KB | 8.0 KB | 48.0 KB | ~10 | ~80 | ~1.2k | 2026-08-31 |
| public.known_devices | 3 | 80.0 KB | 8.0 KB | 64.0 KB | ~20 | ~3.7k | ~120 |  |
| public.password_reset_requests | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~50 | 7 |  |
| public.profiles | 7 | 80.0 KB | 8.0 KB | 32.0 KB | ~20 | ~1.4k | ~5.8k | 2026-11-18 |
| public.rule_execution_logs | 0 | 80.0 KB | 16.0 KB | 32.0 KB | ~20 | ~50 | ~10 |  |
| public.tabelas_frete | ~50 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~520 | ~120 |  |
| public.bio_sync_telemetry | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~50 | ~1.3k |  |
| public.geo_access_rules | 1 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~90 | 1 |  |
| public.clientes | 0 | 64.0 KB | 8.0 KB | 32.0 KB | ~10 | ~370 | ~2.4k | 2026-08-31 |
| public.reward_purchases | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 2 | ~50 | 0 |  |
| public.system_heartbeat | 5 | 64.0 KB | 8.0 KB | 16.0 KB | 5 | ~136.4k | ~4.2k | 2026-12-03 |
| public.transportadora_rotas | 0 | 64.0 KB | 0 B | 56.0 KB | 0 | ~100 | ~60 |  |
| public.delay_predictions_history | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~260 | ~320 |  |
| public.role_permissions | ~30 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | ~30 |  |
| audit_tmp.sql | 0 | 48.0 KB | 8.0 KB | 16.0 KB | 0 | 5 | ~10 |  |
| public.achievements | 6 | 48.0 KB | 8.0 KB | 32.0 KB | ~30 | ~1.6k | ~30 |  |
| public.alertas_custo | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~50 | ~70 |  |
| public.business_rules | 7 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~530 | ~10 |  |
| public.business_rules_config | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 8 | ~80 | ~40 |  |
| public.conciliacao_itens_importados | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~50 | ~20 |  |
| public.error_events | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | 8 |  |
| public.feature_flags | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~8.8k | ~60 |  |
| public.fretes_internos | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~130 | 0 |  |
| public.ip_access_rules | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~40 | ~50 |  |
| public.mitigation_actions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~40 | 7 |  |
| public.permissions | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | ~60 |  |
| public.scheduled_reports | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~470 | 4 |  |
| public.user_onboarding | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 4 | ~40 | ~1.5k |  |
| public.user_ranks | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~1.6k | ~100 |  |
| public.comments | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 7 |  |
| public.freight_decisions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~70 |  |
| public.freight_integration_mappings | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.index_proposals | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~110 |  |
| public.rastreamento_alertas | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~60 |  |
| public.rastreamento_historico_y2026m01 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m02 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m03 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m04 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m05 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m06 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m07 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m08 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m09 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m10 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m11 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2026m12 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2027m01 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2027m02 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2027m03 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2027m04 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2027m05 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.rastreamento_historico_y2027m06 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~60 |  |
| public.remediation_actions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~160 | 3 |  |
| public.user_notification_preferences | 0 | 40.0 KB | 8.0 KB | 32.0 KB | 0 | ~40 | ~1.2k |  |
| public.user_sessions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~130 | 0 |  |
| public.webauthn_credentials | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 7 |  |
| audit_tmp.cfg | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~10 | ~3.2k |  |
| audit_tmp.job_test | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 6 | ~20 |  |
| audit_tmp.req | ~60 | 32.0 KB | 8.0 KB | 16.0 KB | ~40 | ~400 | ~3.2k |  |
| public.ai_delay_predictions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | ~1k |  |
| public.architecture_decisions | 2 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~40 | 3 |  |
| public.bio_sync_alert_rules | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~40 | 3 |  |
| public.bitrix_sync_config | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 2 | ~330 | 4 |  |
| public.carrier_rankings | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~110 | 0 |  |
| public.client_webhooks | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 4 | ~60 | 0 |  |
| public.delivery_receipt_audit | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~70 |  |
| public.freight_selection_rules | 3 | 32.0 KB | 8.0 KB | 16.0 KB | 3 | ~210 | 3 |  |
| public.kanban_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | ~70 |  |
| public.push_subscriptions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 7 |  |
| public.query_telemetry | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.reward_items | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~1.6k | 4 |  |
| public.risk_zones | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~590 | ~120 |  |
| public.user_achievements | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~1.5k |  |
| public.user_panel_preferences | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 8 | 1 |  |
| public.webauthn_challenges | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 7 |  |
| public.ai_chat_messages | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 1 |  |
| public.bitrix_sync_logs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 2 |  |
| public.freight_webhooks | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | ~60 |  |
| public.geo_blocked_attempts | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~140 | 0 |  |
| public.geo_blocking_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 7 |  |
| public.idempotency_keys | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 1 |  |
| public.notificacoes_custo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.organizations | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.prediction_accuracy_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~140 | ~10 |  |
| public.rte_slo_targets | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | ~200 |  |
| public.webhook_deliveries | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.webhook_events_processed | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.webhook_inbound_failures | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~10 |  |
| public.automation_audit_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~50 | 0 |  |
| public.performance_metrics | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~740 | 0 |  |
| public.sla_alerts | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~1.4k | 0 |  |
| public.system_integrity_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~50 | 0 |  |
| public.audit_logs | ~3.7k | 0 B | 0 B | 0 B | 0 | 0 | 0 |  |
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
| audit_logs_y2026m12_changed_fields_idx | public.audit_logs_y2026m12 | 88.0 KB |
| audit_logs_y2026m12_new_data_idx | public.audit_logs_y2026m12 | 5.9 MB |
| audit_logs_y2026m12_old_data_idx | public.audit_logs_y2026m12 | 1.0 MB |
| audit_logs_y2026m12_record_id_created_at_idx | public.audit_logs_y2026m12 | 1.4 MB |
| audit_logs_y2026m12_record_id_table_name_created_at_idx | public.audit_logs_y2026m12 | 1.9 MB |
| audit_logs_y2026m12_user_id_created_at_idx | public.audit_logs_y2026m12 | 1.0 MB |
| gin_notifications_metadata | public.notifications | 248.0 KB |
| idx_notifications_unread | public.notifications | 104.0 KB |
| idx_notifications_user_read | public.notifications | 616.0 KB |
| idx_notifications_user_unread_created | public.notifications | 512.0 KB |
| idx_security_events_type | public.security_events | 136.0 KB |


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
| service_role | ~9k | ~1.7M | 185.48 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM "public"."get_query_regressions_fast"() pgrst_call) SELECT $3::bigint AS total_result_set, pg_catalog.count(_postgrest_t) AS page_total, coalesce(json_agg(_postgrest_t), $` |
| postgres | ~26.4k | ~832.7k | 31.58 | `SELECT net.http_post( url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=$1) \|\| $2, headers := json_build_object( $3,$4, $5,(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=$6), $7,$8` |
| postgres | ~135.7k | ~639.5k | 4.71 | `SELECT public.record_heartbeat()` |
| postgres | ~170 | ~513.5k | 3020.43 | `with page as ( select c.oid, c.relname, c.relrowsecurity, c.relforcerowsecurity, c.relreplident, nc.nspname as schema, -- Computed once here so the final select can reference it for both the -- raw byte count and pg_size` |
| service_role | ~5.9k | ~442k | 74.57 | `WITH pgrst_source AS (INSERT INTO "public"."notifications"("action_url", "message", "metadata", "title", "type", "user_id") SELECT "pgrst_body"."action_url", "pgrst_body"."message", "pgrst_body"."metadata", "pgrst_body".` |
| service_role | ~2.8k | ~431k | 155.37 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "sql", "max_rows" FROM json_to_record(pgrst_payload.json_data) AS _("sql" text, "max_rows" integer) LIMIT ` |
| service_role | ~32.5k | ~249.6k | 7.68 | `WITH pgrst_source AS (INSERT INTO "public"."rate_limit_logs"("blocked", "endpoint", "ip_address", "request_count", "window_start") SELECT "pgrst_body"."blocked", "pgrst_body"."endpoint", "pgrst_body"."ip_address", "pgrst` |
| authenticated | ~13k | ~247.1k | 19.04 | `WITH pgrst_source AS (INSERT INTO "public"."security_events"("description", "event_type", "ip_address", "metadata", "severity", "user_id") SELECT "pgrst_body"."description", "pgrst_body"."event_type", "pgrst_body"."ip_ad` |
| postgres | ~390 | ~205.7k | 531.40 | `SELECT audit_tmp.delta_pull()` |
| service_role | ~9.1k | ~201.8k | 22.27 | `WITH pgrst_source AS (INSERT INTO "public"."rte_gateway_health"("checked_at", "error_message", "gateway", "http_status", "latency_ms", "online") SELECT "pgrst_body"."checked_at", "pgrst_body"."error_message", "pgrst_body` |
| postgres | ~27.1k | ~173.4k | 6.39 | `WITH rows AS ( SELECT id FROM net.http_request_queue ORDER BY id LIMIT $1 ) DELETE FROM net.http_request_queue q USING rows WHERE q.id = rows.id RETURNING q.id, q.method, q.url, timeout_milliseconds, array(select key \|\| ` |
| postgres | ~310 | ~172.1k | 553.29 | `SELECT e.name, n.nspname AS schema, e.default_version, x.extversion AS installed_version, e.comment, ev.schema AS default_version_schema FROM pg_available_extensions e LEFT JOIN pg_extension x ON e.name = x.extname LEFT ` |
| authenticator | ~420 | ~161.8k | 381.69 | `SELECT name FROM pg_timezone_names` |
| service_role | ~2.2k | ~118.2k | 53.45 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT "public"."persist_db_health_snapshot"() pgrst_scalar) pgrst_call) SELECT $3::bigint AS total_result_set, $4 AS page_total, coalesce(json_agg(_postgrest_t.` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 11 |
| pgbouncer | idle | 2 |
| postgres | active | 1 |
| postgres | idle | 1 |
| supabase_admin | idle | 6 |
| supabase_admin |  | 1 |
| supabase_storage_admin | idle | 1 |
