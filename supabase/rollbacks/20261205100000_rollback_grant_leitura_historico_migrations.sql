-- Os roles cli_login_* sao criados e destruidos pela nuvem; o rollback apenas devolve o estado
-- anterior (schema fechado para eles).
DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['cli_login_supabase_read_only_user', 'cli_login_postgres'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE USAGE ON SCHEMA supabase_migrations FROM %I', r);
      EXECUTE format('REVOKE SELECT ON supabase_migrations.schema_migrations FROM %I', r);
    END IF;
  END LOOP;
END
$$;
