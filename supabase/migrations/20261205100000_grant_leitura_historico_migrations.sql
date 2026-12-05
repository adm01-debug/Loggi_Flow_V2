-- A integracao Supabase Preview e a CLI remota conectam com o role temporario de leitura
-- (cli_login_supabase_read_only_user). Sem USAGE no schema supabase_migrations, a leitura do
-- historico remoto falha e a CLI interpreta como historico vazio: todo arquivo local passa a
-- acusar "Remote migration versions not found in local migrations directory.".
-- Sintoma observado: Supabase Preview sempre vermelho mesmo com banco e repo em 296 = 296.
--
-- O grant vai para os roles de leitura da CLI, nunca para PUBLIC: `anon` e `authenticated`
-- sao membros de PUBLIC e passariam a ler o historico de migrations por PostgREST.
DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['cli_login_supabase_read_only_user', 'cli_login_postgres'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('GRANT USAGE ON SCHEMA supabase_migrations TO %I', r);
      EXECUTE format('GRANT SELECT ON supabase_migrations.schema_migrations TO %I', r);
    END IF;
  END LOOP;
END
$$;
