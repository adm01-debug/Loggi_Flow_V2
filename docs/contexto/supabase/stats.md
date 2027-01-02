# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 506.4 MB |
| schema public | 445.5 MB |
| schema internal | 2.8 MB |
| schema audit_tmp | 2.1 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.audit_logs_y2026m12 | ~162.2k | 282.8 MB | 138.4 MB | 144.3 MB | ~130 | ~100 | ~500 | 2026-12-29 |
| public.telemetry_logs | ~119.9k | 78.1 MB | 65.5 MB | 12.6 MB | ~430 | ~720 | ~340 | 2026-12-27 |
| public.audit_logs_y2026m08 | ~3.7k | 14.5 MB | 2.9 MB | 11.5 MB | 0 | ~60 | ~3.7k | 2026-08-31 |
| public.rate_limit_logs | ~6.6k | 11.3 MB | 3.3 MB | 7.9 MB | 0 | ~80 | ~248.5k | 2027-01-02 |
| public.audit_logs_y2026m11 | ~7.3k | 10.7 MB | 4.6 MB | 6.0 MB | 9 | ~80 | ~450 | 2026-11-29 |
| public.rte_gateway_health | ~26.7k | 7.4 MB | 3.3 MB | 4.1 MB | 0 | ~740 | ~21.9k | 2027-01-02 |
| public.audit_logs_y2026m09 | ~5.6k | 7.4 MB | 3.5 MB | 3.8 MB | 0 | ~70 | ~210 | 2026-09-26 |
| public.notifications | ~11.2k | 6.9 MB | 3.7 MB | 3.2 MB | 0 | ~260 | ~27.2k | 2026-12-13 |
| public.audit_logs_y2026m10 | ~4.7k | 5.9 MB | 2.9 MB | 2.9 MB | 0 | ~70 | ~390 | 2026-10-25 |
| public.security_events | ~14.8k | 5.9 MB | 3.3 MB | 2.5 MB | 0 | ~50 | ~6.8k | 2026-12-06 |
| internal.query_baseline | ~4.5k | 2.8 MB | 2.2 MB | 576.0 KB | ~950 | ~30 | ~15.9k | 2026-12-06 |
| public.audit_logs_y2027m01 | ~1000 | 2.3 MB | 1.0 MB | 1.3 MB | 0 | ~160 | ~440 |  |
| public.audit_logs_y2026m07 | 2 | 1.6 MB | 8.0 KB | 1.5 MB | 0 | ~150 | ~1k | 2026-08-31 |
| public.user_sessions | ~3.7k | 1.5 MB | 840.0 KB | 624.0 KB | ~80 | ~3.9k | ~390 | 2027-01-01 |
| audit_tmp.manifest | ~6.8k | 1.3 MB | 1.3 MB | 0 B | ~200 | ~70 |  | 2026-08-31 |
| public.db_health_snapshots | ~790 | 552.0 KB | 408.0 KB | 104.0 KB | 0 | ~1.4k | ~3.7k | 2026-12-25 |
| public.nexus_tactical_logs | ~510 | 512.0 KB | 344.0 KB | 136.0 KB | 3 | ~4.8k | ~270 |  |
| audit_tmp.load_log | ~3.1k | 440.0 KB | 400.0 KB | 0 B | 0 | ~460 |  | 2026-11-23 |
| public.rte_slo_daily_snapshots | ~1.1k | 440.0 KB | 176.0 KB | 232.0 KB | ~60 | ~480 | ~3.5k |  |
| public.coletas | 0 | 208.0 KB | 8.0 KB | 176.0 KB | ~40 | ~300k | ~1.1k | 2026-11-19 |
| public.entregas | 0 | 208.0 KB | 0 B | 184.0 KB | 0 | ~387k | ~1.7k | 2026-12-15 |
| audit_tmp.seed_backup | 0 | 176.0 KB | 24.0 KB | 16.0 KB | 0 | ~10 | ~30 |  |
| public.freight_decisions | 0 | 168.0 KB | 72.0 KB | 64.0 KB | 0 | ~70 | ~80 |  |
| public.contract_test_logs | 3 | 144.0 KB | 16.0 KB | 88.0 KB | 0 | ~560 | ~140 | 2026-12-23 |
| public.transportadoras | 5 | 136.0 KB | 16.0 KB | 80.0 KB | ~20 | ~93.5k | ~2.6k | 2026-08-31 |
| public.known_devices | ~10 | 128.0 KB | 24.0 KB | 64.0 KB | 0 | ~37.9k | ~12.1k | 2027-01-01 |
| public.ocorrencias | 0 | 128.0 KB | 8.0 KB | 112.0 KB | ~30 | ~10.4k | 1 |  |
| public.user_levels | 9 | 120.0 KB | 8.0 KB | 80.0 KB | ~30 | ~38.2k | ~2.7k | 2026-12-03 |
| public.cotacoes_multicanal | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 2 | ~5.1k | ~40 |  |
| public.db_health_score_history | ~170 | 112.0 KB | 48.0 KB | 32.0 KB | 0 | ~480 | ~9.4k |  |
| public.login_attempts | ~10 | 112.0 KB | 8.0 KB | 96.0 KB | ~20 | ~230 | ~40 |  |
| public.audit_logs_y2027m02 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~160 | ~440 |  |
| public.audit_logs_y2027m03 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~160 | ~440 |  |
| public.audit_logs_y2027m04 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~160 | ~440 |  |
| public.audit_logs_y2027m05 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~160 | ~440 |  |
| public.audit_logs_y2027m06 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~160 | ~440 |  |
| public.audit_logs_y2027m07 | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~140 | ~440 |  |
| public.cotacoes_frete | 0 | 104.0 KB | 8.0 KB | 88.0 KB | ~30 | ~110 | ~130 |  |
| public.bio_sync_telemetry | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 3 | ~70 | ~8.2k |  |
| public.geo_blocking_rules | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 4 | ~70 | ~20 |  |
| public.error_events | 0 | 88.0 KB | 24.0 KB | 32.0 KB | 6 | ~70 | ~10 |  |
| public.logistica_reversa | 1 | 88.0 KB | 8.0 KB | 72.0 KB | 1 | ~180 | ~140 |  |
| public.user_roles | 9 | 88.0 KB | 8.0 KB | 48.0 KB | ~20 | ~1.4M | ~73.7k | 2026-11-18 |
| public.conciliacoes | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 8 | ~70 | 8 |  |
| public.db_slo_daily | ~160 | 80.0 KB | 16.0 KB | 32.0 KB | 2 | ~540 | ~550 |  |
| public.feature_flags | ~20 | 80.0 KB | 16.0 KB | 32.0 KB | 5 | ~37.1k | ~25.4k |  |
| public.fornecedores | 0 | 80.0 KB | 8.0 KB | 48.0 KB | ~10 | ~110 | ~1.2k | 2026-08-31 |
| public.password_reset_requests | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~60 | ~10 |  |
| public.profiles | 7 | 80.0 KB | 8.0 KB | 32.0 KB | ~20 | ~11.7k | ~80.8k | 2026-11-18 |
| public.rule_execution_logs | 0 | 80.0 KB | 16.0 KB | 32.0 KB | ~20 | ~60 | ~10 |  |
| public.tabelas_frete | ~50 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~7.6k | ~170 |  |
| public.geo_access_rules | 1 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~110 | 1 |  |
| public.reward_purchases | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 2 | ~70 | 0 |  |
| public.rte_city_ids | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~20 | 3 |  |
| public.clientes | 0 | 64.0 KB | 8.0 KB | 32.0 KB | ~10 | ~5.2k | ~2.4k | 2026-08-31 |
| public.evento_publicacao_falha | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 5 |  |
| public.system_heartbeat | 5 | 64.0 KB | 8.0 KB | 16.0 KB | ~30 | ~142.7k | ~43k | 2026-12-03 |
| public.transportadora_rotas | 0 | 64.0 KB | 0 B | 56.0 KB | 0 | ~110 | ~60 |  |
| public.user_panel_preferences | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~20 | ~20.2k |  |
| public.codigos_rastreio | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 0 | ~20 | ~30 |  |
| public.conciliacao_itens_importados | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~70 | ~20 |  |
| public.delay_predictions_history | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~1.3k | ~1.4k |  |
| public.evento_inbox | 1 | 56.0 KB | 8.0 KB | 40.0 KB | 2 | ~200 | ~20 |  |
| public.idempotency_keys | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 2 | ~60 | 3 |  |
| public.role_permissions | ~30 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~70 | ~30 |  |
| audit_tmp.sql | 0 | 48.0 KB | 8.0 KB | 16.0 KB | 0 | 9 | ~10 |  |
| public.achievements | 6 | 48.0 KB | 8.0 KB | 32.0 KB | ~30 | ~26.1k | ~30 |  |
| public.alertas_custo | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~70 | ~80 |  |
| public.business_rules | 7 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~12.2k | ~10 |  |
| public.business_rules_config | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 8 | ~110 | ~40 |  |
| public.envios_transportadora | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~20 | ~100 |  |
| public.fretes_internos | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~610 | 0 |  |
| public.geo_blocked_attempts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~170 | 2 |  |
| public.ip_access_rules | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | ~60 |  |
| public.mitigation_actions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~50 | ~10 |  |
| public.permissions | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~60 | ~90 |  |
| public.scheduled_reports | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~4.3k | 5 |  |
| public.user_onboarding | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 4 | ~50 | ~24.4k |  |
| public.user_ranks | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~24.5k | ~100 |  |
| public.carrier_api_calls | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | ~280 |  |
| public.comments | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~10 |  |
| public.eventos_rastreio_y202611 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202612 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202701 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202702 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202703 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202704 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202705 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202706 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202707 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202708 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202709 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202710 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202711 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.eventos_rastreio_y202712 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.freight_integration_mappings | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | ~60 |  |
| public.index_proposals | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~80 | ~140 |  |
| public.itens_fatura | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.notificacoes_envio | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.rastreamento_alertas | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~2.2k | ~500 |  |
| public.rastreamento_historico_y2026m01 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m02 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m03 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m04 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m05 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m06 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m07 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m08 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m09 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m10 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m11 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2026m12 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2027m01 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2027m02 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2027m03 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2027m04 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2027m05 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.rastreamento_historico_y2027m06 | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | ~60 |  |
| public.remediation_actions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~200 | 4 |  |
| public.tarefas_logistica | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | 4 | ~70 |  |
| public.user_notification_preferences | 0 | 40.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | ~24k |  |
| public.webauthn_credentials | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | ~10 |  |
| audit_tmp.cfg | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~20 | ~3.5k |  |
| audit_tmp.desativado | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 5 | 1 |  |
| audit_tmp.job_test | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~10 | ~20 |  |
| audit_tmp.req | ~60 | 32.0 KB | 8.0 KB | 16.0 KB | ~40 | ~440 | ~3.5k |  |
| public.ai_delay_predictions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | ~8.4k |  |
| public.app_config | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~20 | ~240 |  |
| public.architecture_decisions | 2 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~50 | 3 |  |
| public.autorizacoes_gasto | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 4 | 0 |  |
| public.bio_sync_alert_rules | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~60 | 3 |  |
| public.carrier_rankings | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~380 | 0 |  |
| public.client_webhooks | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 4 | ~80 | 0 |  |
| public.coleta_itens | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~10 | 0 |  |
| public.delivery_receipt_audit | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | ~80 |  |
| public.entrega_itens | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.envio_parcial_autorizacoes | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 3 | 0 |  |
| public.evento_destinos | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~14k | ~30 |  |
| public.faturas_transportadora | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 1 |  |
| public.freight_selection_rules | 3 | 32.0 KB | 8.0 KB | 16.0 KB | 3 | ~1.7k | 3 |  |
| public.freight_webhooks | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | ~60 |  |
| public.fretes_sem_pedido | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 1 |  |
| public.indicadores_360_chaves | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 3 | 0 |  |
| public.kanban_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | ~70 |  |
| public.malha_cep | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~10 | 0 |  |
| public.outbox | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~80 | 1 |  |
| public.outbox_entregas | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | ~2.2k |  |
| public.pedido_itens | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 1 | 3 |  |
| public.push_subscriptions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | ~10 |  |
| public.query_telemetry | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | 0 |  |
| public.reward_items | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~26.1k | 4 |  |
| public.risk_zones | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~610 | ~1.5k |  |
| public.unidades_transportadora | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.user_achievements | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~490 | ~24.4k |  |
| public.webauthn_challenges | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | ~10 |  |
| public.ai_chat_messages | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 6 |  |
| public.caixas_padrao | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.coletas_eventos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.corridas_loggi | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 9 | 0 |  |
| public.evento_inbox_erros | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | ~10 |  |
| public.geo_blocking_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | ~10 |  |
| public.metas_empresa | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.notificacoes_custo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 0 |  |
| public.organizations | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 0 |  |
| public.origens_despacho | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.prediction_accuracy_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~190 | ~20 |  |
| public.rte_slo_targets | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | ~250 |  |
| public.transportadora_credenciais_trilha | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.webhook_contract_violations | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 8 | 0 |  |
| public.webhook_deliveries | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 0 |  |
| public.webhook_events_processed | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~80 | 0 |  |
| public.webhook_inbound_failures | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~30 |  |
| public.automation_audit_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~80 | 0 |  |
| public.contratos_produzidos | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 6 | 0 |  |
| public.performance_metrics | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~7.5k | 0 |  |
| public.sla_alerts | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~13.1k | 0 |  |
| public.system_integrity_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~80 | 0 |  |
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
| audit_logs_y2026m12_changed_fields_idx | public.audit_logs_y2026m12 | 392.0 KB |
| audit_logs_y2026m12_new_data_idx | public.audit_logs_y2026m12 | 64.6 MB |
| audit_logs_y2026m12_old_data_idx | public.audit_logs_y2026m12 | 6.4 MB |
| audit_logs_y2026m12_record_id_created_at_idx | public.audit_logs_y2026m12 | 14.5 MB |
| audit_logs_y2026m12_record_id_table_name_created_at_idx | public.audit_logs_y2026m12 | 18.8 MB |
| audit_logs_y2027m01_new_data_idx | public.audit_logs_y2027m01 | 528.0 KB |
| audit_logs_y2027m01_old_data_idx | public.audit_logs_y2027m01 | 104.0 KB |
| audit_logs_y2027m01_record_id_created_at_idx | public.audit_logs_y2027m01 | 104.0 KB |
| audit_logs_y2027m01_record_id_table_name_created_at_idx | public.audit_logs_y2027m01 | 144.0 KB |
| audit_logs_y2027m01_user_id_created_at_idx | public.audit_logs_y2027m01 | 88.0 KB |
| gin_notifications_metadata | public.notifications | 256.0 KB |
| idx_notifications_db_regression_recente | public.notifications | 288.0 KB |
| idx_user_sessions_last_active | public.user_sessions | 104.0 KB |


## Storage

_nenhum_


## Auth (agregados)

| métrica | valor |
|---|---|
| usuários (~) | 9 |
| confirmados (~) | 7 |
| criados últimos 30d (~) | 2 |

| provider | usuários (~) |
|---|---|
| email | 8 |
| google | 1 |


## Consultas mais custosas (pg_stat_statements, desde o último reset)
| role | chamadas (~) | total ms (~) | média ms | query |
|---|---|---|---|---|
| authenticated | ~115.1k | ~3.3M | 28.39 | `WITH pgrst_source AS (INSERT INTO "public"."telemetry_logs"("category", "device_info", "message", "metadata", "severity", "url", "user_id") SELECT "pgrst_body"."category", "pgrst_body"."device_info", "pgrst_body"."messag` |
| service_role | ~11.6k | ~2.6M | 226.07 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM "public"."get_query_regressions_fast"() pgrst_call) SELECT $3::bigint AS total_result_set, pg_catalog.count(_postgrest_t) AS page_total, coalesce(json_agg(_postgrest_t), $` |
| postgres | ~28k | ~2.5M | 88.72 | `SELECT public.refresh_dashboard_views()` |
| postgres | ~47.3k | ~1.4M | 30.18 | `SELECT net.http_post( url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=$1) \|\| $2, headers := json_build_object( $3,$4, $5,(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=$6), $7,$8` |
| service_role | ~4.2k | ~862k | 204.32 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "sql", "max_rows" FROM json_to_record(pgrst_payload.json_data) AS _("sql" text, "max_rows" integer) LIMIT ` |
| postgres | ~135.7k | ~639.5k | 4.71 | `SELECT public.record_heartbeat()` |
| postgres | ~680 | ~615k | 907.07 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| service_role | ~61.9k | ~613.9k | 9.91 | `WITH pgrst_source AS (INSERT INTO "public"."rate_limit_logs"("blocked", "endpoint", "ip_address", "request_count", "window_start") SELECT "pgrst_body"."blocked", "pgrst_body"."endpoint", "pgrst_body"."ip_address", "pgrst` |
| postgres | ~170 | ~513.5k | 3020.43 | `with page as ( select c.oid, c.relname, c.relrowsecurity, c.relforcerowsecurity, c.relreplident, nc.nspname as schema, -- Computed once here so the final select can reference it for both the -- raw byte count and pg_size` |
| service_role | ~6k | ~454.8k | 75.66 | `WITH pgrst_source AS (INSERT INTO "public"."notifications"("action_url", "message", "metadata", "title", "type", "user_id") SELECT "pgrst_body"."action_url", "pgrst_body"."message", "pgrst_body"."metadata", "pgrst_body".` |
| authenticated | ~5.4k | ~359.3k | 67.15 | `WITH pgrst_source AS (INSERT INTO "public"."telemetry_logs"("category", "device_info", "message", "metadata", "severity", "url") SELECT "pgrst_body"."category", "pgrst_body"."device_info", "pgrst_body"."message", "pgrst_` |
| authenticated | ~16.2k | ~326.4k | 20.18 | `WITH pgrst_source AS (INSERT INTO "public"."security_events"("description", "event_type", "ip_address", "metadata", "severity", "user_id") SELECT "pgrst_body"."description", "pgrst_body"."event_type", "pgrst_body"."ip_ad` |
| authenticated | ~24.6k | ~325.2k | 13.24 | `WITH pgrst_source AS ( SELECT "public"."feature_flags".* FROM "public"."feature_flags" LIMIT $1 OFFSET $2 ) SELECT $3::bigint AS total_result_set, pg_catalog.count(_postgrest_t) AS page_total, coalesce(json_agg(_postgres` |
| postgres | ~84.3k | ~310k | 3.68 | `WITH rows AS ( SELECT id FROM net.http_request_queue ORDER BY id LIMIT $1 ) DELETE FROM net.http_request_queue q USING rows WHERE q.id = rows.id RETURNING q.id, q.method, q.url, timeout_milliseconds, array(select key \|\| ` |
| service_role | ~11.7k | ~305.2k | 26.18 | `WITH pgrst_source AS (INSERT INTO "public"."rte_gateway_health"("checked_at", "error_message", "gateway", "http_status", "latency_ms", "online") SELECT "pgrst_body"."checked_at", "pgrst_body"."error_message", "pgrst_body` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 5 |
| pgbouncer | idle | 2 |
| postgres | active | 1 |
| postgres | idle | 1 |
| supabase_admin | idle | 2 |
| supabase_admin |  | 1 |
| supabase_storage_admin | idle | 1 |
