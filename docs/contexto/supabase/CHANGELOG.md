# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-05 02:23 UTC

- **functions** alterado (8): `public.check_and_alert_rollback_wal()`, `public.fn_regra_condicao_ok(p_cond jsonb, p_dados jsonb)`, `public.fn_regra_condicoes_ok(p_condicoes jsonb, p_dados jsonb)`, `public.fn_tr_regras_coletas()`, `public.fn_tr_regras_entregas()`, `public.fn_tr_webhook_coletas()`, `public.fn_tr_webhook_entregas()`, `public.notify_client_delivery_status()`
- **migrations** adicionado (2): `20261203130000_fix_alerta_rollback_lanca_excecao.sql_`, `20261204190000_revoga_execute_anon_funcoes_trigger.sql_`

## 2026-12-04 11:00 UTC

- **colunas** alterado (1): `public.audit_logs.new_data`
- **constraints** alterado (17): `public.alertas_custo.alertas_custo_created_by_fkey`, `public.business_rules.business_rules_created_by_fkey`, `public.business_rules_config.business_rules_config_updated_by_fkey`, `public.conciliacao_itens_importados.conciliacao_itens_importados_conciliado_por_fkey`, `public.conciliacoes.conciliacoes_created_by_fkey`, `public.delivery_receipt_audit.delivery_receipt_audit_user_id_fkey`, `public.error_events.error_events_user_id_fkey`, `public.freight_decisions.freight_decisions_user_id_fkey`, `public.geo_access_rules.geo_access_rules_created_by_fkey`, `public.geo_blocking_rules.geo_blocking_rules_created_by_fkey`, `public.geo_blocking_settings.geo_blocking_settings_updated_by_fkey`, `public.index_proposals.index_proposals_applied_by_fkey`, `public.index_proposals.index_proposals_proposed_by_fkey`, `public.kanban_history.kanban_history_action_by_fkey`, `public.logistica_reversa.logistica_reversa_created_by_fkey`, `public.scheduled_reports.scheduled_reports_user_id_fkey`, `public.telemetry_logs.telemetry_logs_user_id_fkey`
- **cron jobs** adicionado (1): `111:risk-zones-sync`
- **functions** adicionado (2): `public.fn_registrar_leitura_pii(p_tabela text, p_record_id text, p_correlation_id text, p_campos text[])`, `public.notify_client_delivery_status()`
- **functions** alterado (15): `public.check_and_alert_health_regression()`, `public.check_and_alert_rollback_wal()`, `public.detect_health_score_regression(p_threshold numeric)`, `public.fn_regra_condicao_ok(p_cond jsonb, p_dados jsonb)`, `public.fn_regra_condicoes_ok(p_condicoes jsonb, p_dados jsonb)`, `public.fn_regras_executar(p_entity_type text, p_entity_id uuid, p_trigger text, p_dados jsonb)`, `public.fn_tr_regras_coletas()`, `public.fn_tr_regras_entregas()`, `public.fn_tr_webhook_coletas()`, `public.fn_tr_webhook_entregas()`, `public.fn_webhook_status_alterado(p_entidade text, p_id uuid, p_numero text, p_old_status text, p_new_status text, p_rastreio text)`, `public.get_transaction_health()`, `public.get_wal_health()`, `public.has_role(_user_id uuid, _role app_role)`, `public.increment_version_column()`
- **indexes** adicionado (2): `public.risk_zones_coordenada_key`, `public.risk_zones_expira_idx`
- **migrations** adicionado (3): `20261203210000_lgpd_fks_e_leitura_pii`, `20261203220000_risk_zones_produtor`, `20261203230000_notificacao_status_cliente`
- **triggers** adicionado (1): `public.entregas.entregas_notify_client_status`

## 2026-12-03 22:05 UTC

- Snapshot inicial.

