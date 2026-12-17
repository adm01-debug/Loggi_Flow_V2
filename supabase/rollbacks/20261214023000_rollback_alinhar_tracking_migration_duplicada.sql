-- Rollback: 20261214023000_alinhar_tracking_migration_duplicada
-- Devolve o tracking de bitrix_sync_config_linha_unica ao timestamp antigo. O
-- DELETE da copia nao volta: aquela versao nasceu com ".sql" grudado e nao
-- corresponde a nenhum arquivo do repo, entao reviver o registro reintroduz a
-- corrupcao. Esta migration nunca tocou DDL de negocio.

UPDATE supabase_migrations.schema_migrations
   SET version = '20261207023000_bitrix_sync_config_linha_unica',
       name    = '20261207023000_bitrix_sync_config_linha_unica'
 WHERE version = '20261207023200_bitrix_sync_config_linha_unica';
