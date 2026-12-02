-- Ficha 07-14 (versionar o executor SQL do MCP)
--
-- Problema: `public.mcp_exec` e `public.mcp_exec_many` existem no banco oficial
-- (jvfhclubfpxrtrrazrgr) mas nunca foram versionadas: `grep -l mcp_exec supabase/migrations/*.sql`
-- nao retornava nada. Sao as funcoes que o MCP "SUPABASE - LOGGI FLOW V2 - MCP" usa para
-- rodar SQL, ou seja, o caminho pelo qual os agentes de IA leem o banco.
-- Num rebuild do banco a partir das migrations elas sumiriam (agentes sem acesso) ou
-- seriam recriadas sem os REVOKE (EXECUTE de PUBLIC liberado por padrao = exposicao).
--
-- Esta migration e NO-OP no banco de hoje: o corpo, a assinatura, o search_path, o
-- SECURITY DEFINER, os grants e os comentarios abaixo foram extraidos do proprio banco
-- em 2026-12-02 via `pg_get_functiondef` / `pg_proc.proacl`. Ela serve para que o
-- rebuild reproduza o estado atual, nao para mudar nada.
--
-- Estado medido em 2026-12-02 (banco oficial):
--   proacl = {postgres=X/postgres,service_role=X/postgres}
--   has_function_privilege('anon'|'authenticated'|'public', ..., 'EXECUTE') = false
--   owner = postgres
--
-- ATENCAO: o corpo destas funcoes executa SQL arbitrario. Nao "melhore" nada aqui:
-- qualquer alteracao de corpo, validacao ou mensagem de erro muda o comportamento do
-- executor que os agentes usam para ler o banco.

CREATE OR REPLACE FUNCTION public.mcp_exec(sql text, max_rows integer DEFAULT 200)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  q text := regexp_replace(sql, '[;\s]+$', '');
  lim int := greatest(coalesce(max_rows, 200), 0);
  rec record; rows jsonb := '[]'::jsonb; n int := 0; affected bigint; t0 timestamptz := clock_timestamp();
begin
  begin
    for rec in execute q loop
      n := n + 1;
      if n <= lim then rows := rows || to_jsonb(rec); end if;
    end loop;
    return jsonb_build_object('rows', rows, 'row_count', n, 'truncated', n > lim, 'ms', round(extract(epoch from clock_timestamp()-t0)*1000));
  exception
    when query_canceled or lock_not_available then raise;
    when others then null;
  end;
  execute q;
  get diagnostics affected = row_count;
  return jsonb_build_object('ok', true, 'rows_affected', affected, 'ms', round(extract(epoch from clock_timestamp()-t0)*1000));
end
$function$
;

CREATE OR REPLACE FUNCTION public.mcp_exec_many(statements text[], max_rows integer DEFAULT 100)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare i int; n int := coalesce(array_length(statements, 1), 0); res jsonb := '[]'::jsonb; t0 timestamptz := clock_timestamp();
begin
  for i in 1 .. n loop
    res := res || jsonb_build_object('i', i, 'sql', left(statements[i], 200), 'result', public.mcp_exec(statements[i], max_rows));
  end loop;
  return jsonb_build_object('ok', true, 'count', n, 'results', res, 'ms', round(extract(epoch from clock_timestamp()-t0)*1000));
end $function$
;

-- Grants exatamente como estao hoje: so service_role (e o owner postgres) tem EXECUTE.
-- CREATE OR REPLACE nao mexe no ACL de funcao que ja existe, logo estes comandos sao
-- no-op no banco atual; num rebuild eles e que fecham o EXECUTE implicito de PUBLIC.
REVOKE ALL ON FUNCTION public.mcp_exec(text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mcp_exec(text, integer) FROM anon;
REVOKE ALL ON FUNCTION public.mcp_exec(text, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.mcp_exec(text, integer) TO service_role;

REVOKE ALL ON FUNCTION public.mcp_exec_many(text[], integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mcp_exec_many(text[], integer) FROM anon;
REVOKE ALL ON FUNCTION public.mcp_exec_many(text[], integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.mcp_exec_many(text[], integer) TO service_role;

-- Comentarios iguais aos que o banco ja tem (obj_description, medido em 2026-12-02).
COMMENT ON FUNCTION public.mcp_exec(text, integer) IS
  'Executor SQL do MCP supabase-loggi-flow-v2-mcp (service_role only). Roda qualquer statement; SELECT retorna rows/row_count/truncated; DML/DDL retorna rows_affected.';

COMMENT ON FUNCTION public.mcp_exec_many(text[], integer) IS
  'N statements em UMA transação, resultado por statement (usa mcp_exec). service_role only.';
