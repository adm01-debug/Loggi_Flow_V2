-- Rollback da migration 20261213070000 (etapa 092).
BEGIN;

ALTER TABLE public.clientes
  DROP COLUMN IF EXISTS cobertura_consultada_em,
  DROP COLUMN IF EXISTS rodonaves_unidade,
  DROP COLUMN IF EXISTS rodonaves_atende;

COMMIT;