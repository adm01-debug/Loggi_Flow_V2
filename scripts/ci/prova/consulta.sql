select nome, codigo_integracao, api_disponivel, cnpj is null as cnpj_nulo
  from public.transportadoras where codigo_integracao = 'braspress';
select version from supabase_migrations.schema_migrations where version like '20261229235000%';
select is_nullable from information_schema.columns
 where table_schema = 'public' and table_name = 'transportadoras' and column_name = 'cnpj';
select policyname from pg_policies
 where schemaname = 'public' and tablename = 'reward_purchases';
