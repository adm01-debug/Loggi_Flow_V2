-- =============================================================================
-- Etapa 289 — Desativar o pull de auditoria do Supabase antigo do Lovable
-- =============================================================================
-- cron.job 44 ('migration-delta-pull', a cada 6h) e 45 ('migration-delta-load',
-- 5 min depois) chamam audit_tmp.delta_pull()/delta_load(), que leem 8 tabelas
-- de auditoria/observabilidade (audit_logs, rate_limit_logs, db_health_*,
-- rte_*, contract_test_logs) do projeto Supabase antigo do Lovable
-- (hgicfqjayrjurivtygqf) via net.http_post, usando uma service_role-equivalente
-- guardada em vault.decrypted_secrets (audit_tmp.cfg.src_service_key) e
-- gravam o resultado localmente em audit_tmp via jsonb_populate_recordset.
--
-- E leitura (pull), nao escrita no banco antigo. Desativa por ser infra de
-- producao com credencial externa viva contra outro projeto Supabase — decisao
-- do dono, nao autonoma (AGENTS.md: DDL/infra em producao fica aberta para
-- aprovacao). So marca active=false: nao apaga o job nem a funcao, reversivel
-- pelo rollback desta etapa.
-- =============================================================================

UPDATE cron.job SET active = false WHERE jobid IN (44, 45) AND jobname IN ('migration-delta-pull', 'migration-delta-load');
