-- Migration: 20261214030000_normalizar_tracking_migrations_sql_grudado
-- Ficha REG-03 (delta 05/12 -> 14/12): o workflow antigo de migration gravava a
-- versao no tracking com ".sql" grudado. Ele deixou 24 registros corrompidos em
-- producao (medido em 14/12), alem da copia 20261207023100 ja tratada pela
-- 20261214023000. Enquanto `version` nao casa com o nome do arquivo, o comparador
-- do Supabase nao reconhece a migration como aplicada e o Supabase Preview cai.
--
-- Duas situacoes, medidas ao vivo:
--   - 5 versoes com ".sql" tem gemeo identico sem ".sql" no tracking
--     (a mesma migration foi registrada duas vezes) -> remove a linha corrompida;
--   - 19 versoes com ".sql" estao sozinhas, e existe o arquivo correspondente em
--     supabase/migrations/ -> renomeia a versao removendo o sufixo.
-- Nenhum DDL de negocio e tocado: so o livro de migrations.
--
-- Reversao: supabase/rollbacks/20261214030000_rollback_normalizar_tracking_migrations_sql_grudado.sql

-- Versoes que aparecem duas vezes: o registro bom ja existe sem o sufixo.
DELETE FROM supabase_migrations.schema_migrations
 WHERE version IN (
   '20261202120000_streak_por_auth_uid.sql',
   '20261202130000_tempo_medio_coleta_real.sql',
   '20261202140000_alerta_rollback_e_wal.sql',
   '20261202150000_produtor_performance_metrics.sql',
   '20261203130000_fix_alerta_rollback_lanca_excecao.sql'
 );

-- Versoes registradas apenas com o sufixo: renomeia para casar com o arquivo.
UPDATE supabase_migrations.schema_migrations
   SET version = replace(version, '.sql', ''),
       name    = replace(coalesce(name, version), '.sql', '')
 WHERE version IN (
   '20261207000000_ui_preferences_no_banco.sql',
   '20261207050000_profiles_proteger_cargo.sql',
   '20261207054500_storage_remocao_so_dono.sql',
   '20261207093500_storage_limites_buckets.sql',
   '20261207210000_entrega_dados_fiscais_fisicos.sql',
   '20261207211000_envios_transportadora.sql',
   '20261207212000_eventos_rastreio.sql',
   '20261207213000_codigos_rastreio.sql',
   '20261207214000_cotacoes_frete_completas.sql',
   '20261207215000_coletas_transportadora.sql',
   '20261207220000_faturas_transportadora.sql',
   '20261207221000_transportadoras_cadastro_real.sql',
   '20261207222000_unidades_malha.sql',
   '20261207223000_rte_city_ids.sql',
   '20261207224000_notificacoes_envio.sql',
   '20261207225000_auditoria_status_transportadora.sql',
   '20261209233000_add_user_xp_exige_dono.sql',
   '20261210020000_get_leaderboard_periodo.sql',
   '20261210073000_rls_particoes_eventos_rastreio.sql'
 );