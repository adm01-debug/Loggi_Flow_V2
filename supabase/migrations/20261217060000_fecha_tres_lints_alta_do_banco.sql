-- Os tres achados ALTA do linter do banco, fechados.
--
-- Evidencia: `db.lints` do snapshot de 2026-12-17
-- (`docs/contexto/supabase/snapshot.json`), publicado em
-- `docs/agentes/banco.md`. Sao os unicos tres ALTA de 348 achados:
--
--   1. secdef_mutable_search_path | audit_tmp.delta_load()
--   2. secdef_mutable_search_path | audit_tmp.delta_pull()
--   3. view_security_definer      | public.evento_fila_saude
--
-- (1) e (2): as duas funcoes sao `SECURITY DEFINER` sem `SET search_path`, o que
-- as deixa abertas a sequestro de search_path. Medido no dump
-- (`docs/contexto/supabase/functions/audit_tmp/delta_load__12ae32cb1ec02d01.sql`
-- e `delta_pull__12ae32cb1ec02d01.sql`): as duas sao stub, o corpo inteiro e
-- `begin return 0; end`. Sobraram da auditoria do cutover.
--
-- O conserto certo seria `drop function` — codigo morto em schema `_tmp` nao
-- precisa de privilegio de dono nenhum. Mas delecao e decisao do dono
-- (`AGENTS.md`), entao aqui so se trava o `search_path`, que e reversivel e nao
-- apaga nada. Se o dono preferir apagar, o rollback desta ficha nao serve: use
-- `drop function audit_tmp.delta_load(); drop function audit_tmp.delta_pull();`.
--
-- (3) a view roda como owner (`postgres`) e, por isso, ignora a RLS das quatro
-- tabelas base. Com `security_invoker = true` ela passa a rodar com os
-- privilegios de quem consulta. Medido antes de mexer: so `service_role` tem
-- SELECT nessas tabelas e na view, e o unico leitor da view e a edge
-- `eventos-admin`, que usa `SUPABASE_SERVICE_ROLE_KEY` — `service_role` passa por
-- cima de RLS, entao a tela do barramento continua enxergando a fila. Nenhum
-- outro consumidor foi encontrado em `src/`, `supabase/functions/`, cron, trigger
-- ou outra view.
-- =============================================================================

BEGIN;

-- SECURITY DEFINER justificado: as duas funcoes ja nasceram `SECURITY DEFINER` na
-- auditoria do cutover e seguem assim; esta migration nao concede privilegio novo
-- — ela so fixa `search_path` vazio, que e exatamente o que o lint pede. O corpo
-- continua sendo o stub `begin return 0; end`.
create or replace function audit_tmp.delta_load()
returns integer
language plpgsql
security definer
set search_path = ''
as $$ begin return 0; end $$;

create or replace function audit_tmp.delta_pull()
returns integer
language plpgsql
security definer
set search_path = ''
as $$ begin return 0; end $$;

-- A view passa a respeitar a RLS das tabelas base.
alter view public.evento_fila_saude set (security_invoker = true);

COMMIT;
