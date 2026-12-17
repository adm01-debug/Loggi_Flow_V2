-- Etapa 028 do PLANO_FRONTEND_CONTRATOS: idempotencia com liberacao.
--
-- O helper antigo (`_shared/idempotency.ts`) gravava a chave e nunca a
-- removia: um webhook que falhasse depois do claim ficava marcado como
-- processado e a retentativa do provedor era descartada em silencio.
--
-- `status` distingue os tres estados; `processing` velho (>= 15 min) e retomado
-- pela function. A unique continua sendo so `idempotency_key`, formato
-- `<provider>:<event_id>`.
--
-- Idempotente: pode rodar de novo sem efeito.

alter table public.idempotency_keys
  add column if not exists status text not null default 'completed';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'idempotency_keys_status_check'
      and conrelid = 'public.idempotency_keys'::regclass
  ) then
    alter table public.idempotency_keys
      add constraint idempotency_keys_status_check
      check (status in ('processing', 'completed'));
  end if;
end $$;

create index if not exists idx_idempotency_keys_processing
  on public.idempotency_keys (processed_at)
  where status = 'processing';

comment on column public.idempotency_keys.status is
  'processing = claim ativo (retomado apos 15 min sem conclusao); completed = evento processado com sucesso.';