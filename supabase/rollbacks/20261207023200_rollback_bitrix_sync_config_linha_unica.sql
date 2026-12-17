-- Reverte 20261207023000: volta a permitir mais de uma linha em bitrix_sync_config.
DROP INDEX IF EXISTS public.bitrix_sync_config_linha_unica;
