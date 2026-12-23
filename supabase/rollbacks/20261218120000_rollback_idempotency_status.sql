-- Volta idempotency_keys ao estado sem a coluna status.
-- Depois disso o helper antigo voltaria a gravar a chave sem liberacao em falha;
-- so reverta se a coluna nova causar problema maior que o descarte silencioso
-- de retentativas. Chaves ja gravadas permanecem (status e apagado junto).
-- =============================================================================

BEGIN;

drop index if exists public.idx_idempotency_keys_processing;
alter table public.idempotency_keys drop constraint if exists idempotency_keys_status_check;
alter table public.idempotency_keys drop column if exists status;

COMMIT;