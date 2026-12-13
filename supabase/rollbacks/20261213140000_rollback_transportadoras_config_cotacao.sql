-- Rollback da migration 20261213140000 (etapa 015).
BEGIN;

DROP INDEX IF EXISTS public.transportadoras_codigo_integracao_key;

ALTER TABLE public.transportadoras
  DROP CONSTRAINT IF EXISTS transportadoras_fator_cubagem_check,
  DROP CONSTRAINT IF EXISTS transportadoras_tipo_frete_padrao_check;

ALTER TABLE public.transportadoras
  DROP COLUMN IF EXISTS limite_peso_modal,
  DROP COLUMN IF EXISTS fator_cubagem,
  DROP COLUMN IF EXISTS tipo_frete_padrao,
  DROP COLUMN IF EXISTS modal_padrao,
  DROP COLUMN IF EXISTS codigo_integracao;

COMMIT;