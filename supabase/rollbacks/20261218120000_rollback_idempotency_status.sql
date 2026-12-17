-- Rollback de 20261218120000_idempotency_status.sql (etapa 028).
--
-- A migration so adicionou: coluna `status` com default, o check e um indice
-- parcial. Nada de dado existente e apagado — a coluna some e as chaves voltam
-- a ter so `idempotency_key`. O que NAO volta: as chaves gravadas como
-- `processing` pela function passam a ser lidas como se nao houvesse status.

drop index if exists public.idx_idempotency_keys_processing;

alter table public.idempotency_keys
  drop constraint if exists idempotency_keys_status_check;

alter table public.idempotency_keys
  drop column if exists status;
