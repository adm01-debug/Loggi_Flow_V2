-- =============================================================================
-- Os seis achados `function_search_path_mutable` que sobraram no linter do banco.
-- =============================================================================
-- A migration 20261217060000 fechou os tres ALTA do snapshot de 2026-12-17, mas
-- o linter do painel (advisors, medido em 2026-12-17 11:4x UTC) ainda acusa
-- seis funcoes com `search_path` mutavel — nivel WARN, mesma familia do achado
-- ALTA, so que em funcoes que o snapshot antigo nao listava com esse nome:
--
--   audit_tmp.first_diff, audit_tmp.load, audit_tmp.pull
--   public.set_fretes_sem_pedido_updated_at
--   public.fn_regra_condicao_ok, public.fn_regra_condicoes_ok
--
-- Nenhuma das seis tem `SET search_path` (medido por `proconfig` = NULL em
-- pg_proc). Duas delas sao SECURITY INVOKER, entao o risco e menor, mas a
-- correcao e a mesma e nao muda comportamento: fixar o `search_path` que o
-- resolvedor ja usava por default.
--
-- Por que `alter function ... set search_path` e nao `create or replace`:
-- alter nao toca no corpo, entao nao ha chance de divergir do corpo vivo — que
-- e o que a ficha 12-01 cobrou das migrations anteriores.
--
-- Escolha de caminho, medida no dump de cada funcao:
--
--   * audit_tmp.load executa SQL dinamico (`EXECUTE v_q`) montado a partir de
--     `p_table regclass`, que imprime nome NAO qualificado quando a tabela e
--     visivel no search_path. Por isso o caminho inclui `public`:
--     `audit_tmp, public`. Com `''` o `EXECUTE` deixaria de achar a tabela.
--   * audit_tmp.pull e audit_tmp.first_diff qualificam tudo (net.http_post,
--     audit_tmp.cfg, vault.decrypted_secrets) e funcionam com o mesmo caminho.
--   * public.fn_regra_condicoes_ok chama public.fn_regra_condicao_ok sem
--     qualificar: `public` no caminho mantem a resolucao.
--   * public.set_fretes_sem_pedido_updated_at so usa `now()`.
--
-- Reversivel: `supabase/rollbacks/20261217120000_rollback_search_path_explicito_funcoes_restantes.sql`
-- faz `reset search_path` nas seis, voltando exatamente ao estado medido.
-- =============================================================================

BEGIN;

alter function audit_tmp.first_diff(text, text, integer) set search_path = 'audit_tmp, public';
alter function audit_tmp.load(bigint, regclass, text, boolean) set search_path = 'audit_tmp, public';
alter function audit_tmp.pull(text) set search_path = 'audit_tmp, public';

alter function public.set_fretes_sem_pedido_updated_at() set search_path = 'public';
alter function public.fn_regra_condicao_ok(jsonb, jsonb) set search_path = 'public';
alter function public.fn_regra_condicoes_ok(jsonb, jsonb) set search_path = 'public';

COMMIT;