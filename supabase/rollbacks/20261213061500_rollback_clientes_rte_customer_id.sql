-- Rollback da migration 20261213061500 (etapa 087).
BEGIN;

ALTER TABLE public.clientes
  DROP COLUMN IF EXISTS rte_customer_id;

COMMIT;