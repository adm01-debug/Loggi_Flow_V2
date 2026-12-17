-- =============================================================================
-- Desfaz 20261217120000: as seis funcoes voltam a ter `search_path` mutavel.
-- =============================================================================
-- So use se algo nao medido depender de resolver nome pelo search_path da
-- sessao nessas funcoes (os seis corpos foram lidos antes de fixar: nenhum
-- depende disso hoje). Reabre os seis achados `function_search_path_mutable`.
-- =============================================================================

BEGIN;

alter function audit_tmp.first_diff(text, text, integer) reset search_path;
alter function audit_tmp.load(bigint, regclass, text, boolean) reset search_path;
alter function audit_tmp.pull(text) reset search_path;

alter function public.set_fretes_sem_pedido_updated_at() reset search_path;
alter function public.fn_regra_condicao_ok(jsonb, jsonb) reset search_path;
alter function public.fn_regra_condicoes_ok(jsonb, jsonb) reset search_path;

COMMIT;