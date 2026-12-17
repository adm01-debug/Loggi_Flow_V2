-- Desfaz o fechamento dos tres lints ALTA: as duas funcoes de audit_tmp voltam a
-- ter `search_path` mutavel e a view volta a rodar como owner, ignorando a RLS
-- das tabelas base. Reabre os tres achados ALTA — so use se algo nao medido
-- depender desse comportamento.
-- =============================================================================

BEGIN;

-- SECURITY DEFINER justificado: nao ha privilegio novo aqui; e a volta exata ao
-- estado anterior das duas funcoes stub da auditoria do cutover, sem `SET
-- search_path`, como o snapshot de 2026-12-17 as media.
create or replace function audit_tmp.delta_load()
returns integer
language plpgsql
security definer
as $$ begin return 0; end $$;

create or replace function audit_tmp.delta_pull()
returns integer
language plpgsql
security definer
as $$ begin return 0; end $$;

alter view public.evento_fila_saude set (security_invoker = false);

COMMIT;
