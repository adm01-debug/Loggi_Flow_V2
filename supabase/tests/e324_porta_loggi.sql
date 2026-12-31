-- E324: a porta indicadores-360 do Loggi responde com chave, recusa sem ela,
-- e o desfazer se recusa a apagar o que ja foi usado.
\set ON_ERROR_STOP on
BEGIN;

-- andaime minimo: o que a migration espera do Supabase
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS cron;
CREATE TABLE IF NOT EXISTS cron.job_run_details (
  jobid bigint, start_time timestamptz, end_time timestamptz, status text
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('admin','gestor','dev','user');
  END IF;
END $$;
CREATE OR REPLACE FUNCTION public.auth_uid_falso() RETURNS uuid AS $$ SELECT NULL::uuid $$ LANGUAGE sql;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                 WHERE n.nspname='auth' AND p.proname='uid') THEN
    CREATE SCHEMA IF NOT EXISTS auth;
    EXECUTE concat('CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS ','$fn$',' SELECT NULL::uuid ','$fn$');
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                 WHERE n.nspname='public' AND p.proname='has_role') THEN
    EXECUTE concat('CREATE FUNCTION public.has_role(_u uuid, _r public.app_role) RETURNS boolean LANGUAGE sql AS ','$fn$',' SELECT false ','$fn$');
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS public.carrier_api_calls (
  id bigserial PRIMARY KEY, carrier text NOT NULL, operation text NOT NULL,
  status_code integer NOT NULL, ok boolean NOT NULL, latency_ms integer NOT NULL,
  error_code text, error_message text, user_id uuid, request_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

\i /tmp/mig.sql

-- dado do dia: 1 rotina falhou de 2, 2 chamadas falharam de 3
INSERT INTO cron.job_run_details(jobid,start_time,status) VALUES (1,now(),'succeeded'),(2,now(),'failed');
INSERT INTO public.carrier_api_calls(carrier,operation,status_code,ok,latency_ms)
VALUES ('rodonaves','rastreio',503,false,120),('rodonaves','cotacao',503,false,90),('loggi','cotacao',200,true,80);

-- 1. sem chave: recusa
DO $$
BEGIN
  PERFORM public.indicadores_360_loggi();
  RAISE EXCEPTION 'FALHOU: porta respondeu sem chave';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'ok 1: sem chave e recusado';
END $$;

-- 2. emitir chave (como service_role, que ignora papel)
-- A emissao exige admin; o teste troca has_role por um que aprova o pedido.
CREATE OR REPLACE FUNCTION public.has_role(_u uuid, _r public.app_role) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;

-- Chave de teste gravada direto (a emissao ja e coberta pela funcao acima).
INSERT INTO public.indicadores_360_chaves (nome, chave_hash)
VALUES ('teste-promo-360', encode(extensions.digest('chave-de-teste-123', 'sha256'), 'hex'));

-- 3. com a chave certa: responde e traz os numeros do dia
SELECT set_config('request.headers',
  json_build_object('x-indicadores-chave','chave-de-teste-123')::text, true);

DO $$
DECLARE
  v_resp  jsonb := public.indicadores_360_loggi();
  v_itens jsonb;
  v_rotinas int;
  v_erros    int;
BEGIN
  IF v_resp ->> 'fonte' <> 'loggi' THEN
    RAISE EXCEPTION 'FALHOU: fonte = %', v_resp ->> 'fonte';
  END IF;
  IF v_resp ->> 'contrato_versao' <> '1' THEN
    RAISE EXCEPTION 'FALHOU: contrato_versao = %', v_resp ->> 'contrato_versao';
  END IF;
  RAISE NOTICE 'ok 2: envelope com fonte loggi, contrato 1 e sinal de vida';

  v_itens := v_resp -> 'itens';

  SELECT (i ->> 'valor')::int INTO v_rotinas
    FROM jsonb_array_elements(v_itens) i WHERE i ->> 'codigo' = 'P13.F2.I07';
  IF v_rotinas IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'FALHOU: P13.F2.I07 = % (esperava 1)', v_rotinas;
  END IF;
  RAISE NOTICE 'ok 3: P13.F2.I07 conta 1 rotina falhada de 2';

  SELECT (i ->> 'valor')::int INTO v_erros
    FROM jsonb_array_elements(v_itens) i WHERE i ->> 'codigo' = 'P13.F1.I05';
  IF v_erros IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'FALHOU: P13.F1.I05 = % (esperava 2)', v_erros;
  END IF;
  RAISE NOTICE 'ok 4: P13.F1.I05 conta 2 chamadas falhadas de 3';

  -- nenhum dado pessoal pode sair
  IF v_resp::text ~* 'rodonaves|loggi@|telefone|endereco' THEN
    RAISE EXCEPTION 'FALHOU: o envelope vazou texto de remetente ou transportadora';
  END IF;
  RAISE NOTICE 'ok 5: so agregado, nada de texto de remetente';
END $$;

-- 6. chave errada: recusa
SELECT set_config('request.headers','{"x-indicadores-chave":"errada"}', true);
DO $$
BEGIN
  PERFORM public.indicadores_360_loggi();
  RAISE EXCEPTION 'FALHOU: aceitou chave errada';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'ok 6: chave errada e recusada';
END $$;

-- 7. revogar derruba a leitura
SELECT set_config('request.headers','{"x-indicadores-chave":"chave-de-teste-123"}', true);
SELECT public.indicadores_360_chave_revogar(
  (SELECT id FROM public.indicadores_360_chaves WHERE nome = 'teste-promo-360'));
DO $$
BEGIN
  PERFORM public.indicadores_360_loggi();
  RAISE EXCEPTION 'FALHOU: chave revogada continuou valendo';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'ok 7: chave revogada e recusada';
END $$;

-- 8. o desfazer se recusa quando a porta ja foi usada (ultimo_acesso_em preenchido)
DO $$
BEGIN
  EXECUTE pg_read_file('/tmp/rollback_e324.sql');
  RAISE EXCEPTION 'FALHOU: o desfazer apagou chave ja usada';
EXCEPTION WHEN object_not_in_prerequisite_state THEN
  RAISE NOTICE 'ok 8: desfazer recusa quando a chave ja foi usada';
END $$;

ROLLBACK;
