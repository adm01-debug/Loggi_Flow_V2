-- Manifesto de auditoria — detalhado por objeto
-- Sections: tables, columns, indexes, policies, functions, triggers
-- Padrão idempotente: TEMP TABLE + INSERT estático + ORDER BY section,key + DROP no fim

CREATE TEMP TABLE _manifest_detail (section text, key text, def text);

INSERT INTO _manifest_detail
SELECT 'table'::text AS section, schemaname||'.'||tablename AS key,
       md5(schemaname||tablename) AS def
  FROM pg_tables WHERE schemaname IN ('public','internal')
UNION ALL
-- Columns (com NOT NULL e default)
SELECT 'column', table_schema||'.'||table_name||'.'||column_name,
       md5(table_schema||table_name||column_name||data_type||COALESCE(is_nullable,'')::text||COALESCE(column_default,''))
  FROM information_schema.columns
  WHERE table_schema IN ('public','internal')
UNION ALL
-- Indexes
SELECT 'index', schemaname||'.'||indexname, md5(indexdef)
  FROM pg_indexes WHERE schemaname IN ('public','internal')
UNION ALL
-- Policies
SELECT 'policy', schemaname||'.'||tablename||'.'||policyname,
       md5(policyname||COALESCE(cmd,'')||COALESCE(qual,'')||COALESCE(with_check,'')||COALESCE(roles::text,''))
  FROM pg_policies WHERE schemaname IN ('public','storage')
UNION ALL
-- Functions
SELECT 'function', n.nspname||'.'||p.proname, md5(pg_get_functiondef(p.oid))
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('public','internal')
UNION ALL
-- Triggers
SELECT 'trigger', n.nspname||'.'||c.relname||'.'||t.tgname,
       md5(t.tgname||c.relname||t.tgenabled::text)
  FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND NOT t.tgisinternal;

SELECT section, key, def FROM _manifest_detail ORDER BY section, key;

DROP TABLE _manifest_detail;
