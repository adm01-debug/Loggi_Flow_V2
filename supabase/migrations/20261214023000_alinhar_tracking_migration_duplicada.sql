-- Migration: 20261214023000_alinhar_tracking_migration_duplicada
-- Ficha REG-03 (delta 05/12 -> 14/12): duas migrations nasceram com a mesma versao
-- 20261207023000 (#725: bitrix_sync_config_linha_unica e reward_purchases_entrega),
-- e uma copia de reward_purchases_entrega entrou como 20261207023100 no #880. No
-- banco vivo o tracking ficou com as tres versoes, e a copia gravada com ".sql"
-- grudado -- corrupcao que derruba o comparador do Supabase em toda PR seguinte.
--
-- Esta migration alinha o tracking com os arquivos que ficaram no repo:
--   - bitrix_sync_config_linha_unica virou 20261207023200 (arquivo renomeado);
--   - 20261207023100_reward_purchases_entrega foi removida do repo porque o
--     conteudo era identico ao 20261207023000_reward_purchases_entrega.
-- O DDL nao muda: indice unico, colunas e trigger ja estao no banco vivo.
--
-- Reversao: supabase/rollbacks/20261214023000_rollback_alinhar_tracking_migration_duplicada.sql

UPDATE supabase_migrations.schema_migrations
   SET version = '20261207023200_bitrix_sync_config_linha_unica',
       name    = '20261207023200_bitrix_sync_config_linha_unica'
 WHERE version = '20261207023000_bitrix_sync_config_linha_unica';

DELETE FROM supabase_migrations.schema_migrations
 WHERE version = '20261207023100_reward_purchases_entrega.sql';
