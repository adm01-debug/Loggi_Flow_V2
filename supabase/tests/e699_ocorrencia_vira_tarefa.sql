-- E699: a ocorrencia de transporte vira trabalho com dono, prazo e solucao.
--
-- Roda em banco descartavel, contra a estrutura real de `ocorrencias` (as colunas
-- que a tela e o webhook usam). So a ocorrencia e os dois perfis sao montados aqui;
-- o resto e o Supabase (auth.uid, has_role). NAO roda em producao.
--   pg-descartavel subir --horas 2
--   psql "$URL" -v ON_ERROR_STOP=1 --single-transaction -f supabase/migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql
--   psql "$URL" -v ON_ERROR_STOP=1 --single-transaction -f supabase/tests/e699_ocorrencia_vira_tarefa.sql
\set ON_ERROR_STOP on
BEGIN;

DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY);
CREATE TABLE IF NOT EXISTS public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id));

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'user', 'visitante');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION public.has_role(u uuid, r public.app_role)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM (VALUES
    ('11111111-1111-1111-1111-111111111111'::uuid, 'admin'::public.app_role),
    ('22222222-2222-2222-2222-222222222222'::uuid, 'user'::public.app_role)) v(uid, papel)
   WHERE v.uid = u AND v.papel = r);
$$;

CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

INSERT INTO auth.users (id) VALUES
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333') ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id) SELECT id FROM auth.users ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.entregas (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
INSERT INTO public.entregas (id) VALUES ('aaaaaaaa-0000-0000-0000-000000000001') ON CONFLICT DO NOTHING;
INSERT INTO public.ocorrencias (id, entrega_id, tipo_ocorrencia)
  VALUES ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'carrier-lalamove')
  ON CONFLICT DO NOTHING;

-- 1) Visitante nao executa (nem abre, nem encerra).
SET ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM public.ocorrencia_abrir_tarefa('bbbbbbbb-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'FALHOU: visitante abriu a tarefa';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;

-- 2) Sem sessao, a RPC recusa com sem_permissao.
SET ROLE authenticated;
DO $$
BEGIN
  BEGIN
    PERFORM public.ocorrencia_abrir_tarefa('bbbbbbbb-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'FALHOU: sem sessao abriu a tarefa';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- 3) Usuario comum da Logistica assume: responsavel e prazo gravados.
SET request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT public.ocorrencia_abrir_tarefa('bbbbbbbb-0000-0000-0000-000000000001', NULL, 48) IS NOT NULL;
DO $$
DECLARE v public.ocorrencias;
BEGIN
  SELECT * INTO v FROM public.ocorrencias WHERE id = 'bbbbbbbb-0000-0000-0000-000000000001';
  IF v.responsavel_id IS DISTINCT FROM '22222222-2222-2222-2222-222222222222'::uuid THEN
    RAISE EXCEPTION 'FALHOU: responsavel nao gravado';
  END IF;
  IF v.prazo_em IS NULL OR v.prazo_em < now() + interval '47 hours' THEN
    RAISE EXCEPTION 'FALHOU: prazo nao gravado';
  END IF;
END $$;

-- 4) Prazo fora da faixa recusa.
DO $$
BEGIN
  BEGIN
    PERFORM public.ocorrencia_abrir_tarefa('bbbbbbbb-0000-0000-0000-000000000001', NULL, 0);
    RAISE EXCEPTION 'FALHOU: prazo 0 aceito';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
END $$;

-- 5) Encerrar sem solucao recusa; com solucao encerra.
DO $$
BEGIN
  BEGIN
    PERFORM public.ocorrencia_encerrar('bbbbbbbb-0000-0000-0000-000000000001', '   ');
    RAISE EXCEPTION 'FALHOU: encerrou sem solucao';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
END $$;
SELECT public.ocorrencia_encerrar('bbbbbbbb-0000-0000-0000-000000000001', 'Ressarcido o cliente e reenviado') IS NOT NULL;
DO $$
DECLARE v public.ocorrencias;
BEGIN
  SELECT * INTO v FROM public.ocorrencias WHERE id = 'bbbbbbbb-0000-0000-0000-000000000001';
  IF v.encerrada_em IS NULL OR v.resolvida IS NOT TRUE THEN
    RAISE EXCEPTION 'FALHOU: nao encerrou';
  END IF;
  BEGIN
    PERFORM public.ocorrencia_encerrar('bbbbbbbb-0000-0000-0000-000000000001', 'de novo');
    RAISE EXCEPTION 'FALHOU: encerrou duas vezes';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;
END $$;
RESET ROLE;

-- 6) Fora da Logistica nao abre.
SET ROLE authenticated;
SET request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
DO $$
BEGIN
  BEGIN
    PERFORM public.ocorrencia_abrir_tarefa('bbbbbbbb-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'FALHOU: quem nao e da logistica abriu';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;

-- 7) Prazo vencido aparece e e cobrado uma vez so.
INSERT INTO public.ocorrencias (id, entrega_id, tipo_ocorrencia, responsavel_id, prazo_em)
  VALUES ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001',
          'carrier-rodonaves', '22222222-2222-2222-2222-222222222222', now() - interval '10 hours')
  ON CONFLICT DO NOTHING;
SET ROLE authenticated;
SET request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.ocorrencias_prazo_vencido()) <> 1 THEN
    RAISE EXCEPTION 'FALHOU: prazo vencido nao apareceu';
  END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
  IF (public.ocorrencia_cobrar_prazo(200)->>'avisadas')::int <> 1 THEN
    RAISE EXCEPTION 'FALHOU: nao cobrou';
  END IF;
  IF (public.ocorrencia_cobrar_prazo(200)->>'avisadas')::int <> 0 THEN
    RAISE EXCEPTION 'FALHOU: cobrou duas vezes na mesma hora';
  END IF;
END $$;

ROLLBACK;
\echo 'E699 OK'
