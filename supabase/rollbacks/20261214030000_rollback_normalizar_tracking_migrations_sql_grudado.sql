-- Rollback: 20261214030000_normalizar_tracking_migrations_sql_grudado
-- Devolve o tracking ao formato antigo (sufixo ".sql"), que era o que o workflow
-- gravava antes da correcao. Nao reintroduz nada de DDL de negocio.
--
-- ATENCAO: reexecutar este rollback reintroduz a corrupcao que derruba o
-- comparador do Supabase. Use so se a migration precisar ser reaplicada.

INSERT INTO supabase_migrations.schema_migrations (version, name) VALUES
  ('20261202120000_streak_por_auth_uid.sql', '20261202120000_streak_por_auth_uid.sql'),
  ('20261202130000_tempo_medio_coleta_real.sql', '20261202130000_tempo_medio_coleta_real.sql'),
  ('20261202140000_alerta_rollback_e_wal.sql', '20261202140000_alerta_rollback_e_wal.sql'),
  ('20261202150000_produtor_performance_metrics.sql', '20261202150000_produtor_performance_metrics.sql'),
  ('20261203130000_fix_alerta_rollback_lanca_excecao.sql', '20261203130000_fix_alerta_rollback_lanca_excecao.sql')
ON CONFLICT DO NOTHING;

UPDATE supabase_migrations.schema_migrations
   SET version = version || '.sql',
       name    = coalesce(name, version) || '.sql'
 WHERE version IN (
   '20261207000000_ui_preferences_no_banco',
   '20261207050000_profiles_proteger_cargo',
   '20261207054500_storage_remocao_so_dono',
   '20261207093500_storage_limites_buckets',
   '20261207210000_entrega_dados_fiscais_fisicos',
   '20261207211000_envios_transportadora',
   '20261207212000_eventos_rastreio',
   '20261207213000_codigos_rastreio',
   '20261207214000_cotacoes_frete_completas',
   '20261207215000_coletas_transportadora',
   '20261207220000_faturas_transportadora',
   '20261207221000_transportadoras_cadastro_real',
   '20261207222000_unidades_malha',
   '20261207223000_rte_city_ids',
   '20261207224000_notificacoes_envio',
   '20261207225000_auditoria_status_transportadora',
   '20261209233000_add_user_xp_exige_dono',
   '20261210020000_get_leaderboard_periodo',
   '20261210073000_rls_particoes_eventos_rastreio'
 );