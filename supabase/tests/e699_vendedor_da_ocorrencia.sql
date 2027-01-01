-- E699 (devolucao 01/01 19:44, caminho a): o vendedor do pedido e avisado.
--
-- Roda em banco descartavel, contra a estrutura real de `ocorrencias`, `entregas`
-- e `notifications`. So o necessario e montado aqui; auth.uid, has_role e a RLS de
-- notifications sao os do Supabase. NAO roda em producao.
--
--   pg-descartavel subir --horas 2
--   psql "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/e699_vendedor_da_ocorrencia.sql
--
-- O proprio teste carrega as duas migrations (\ir) dentro da mesma transacao e
-- termina com ROLLBACK: um banco limpo basta e nada fica gravado.
\set ON_ERROR_STOP on
BEGIN;

-- Processo de ligacao de pg_dump/pg_restore: clona os privilegios de EXECUTE das
-- migrations passadas para o objeto NOVO, para que o REVOKE/GRANT da migration
-- que vem em seguida faca sentido (no descartavel vazio o REVOKE e no-op).
-- E o que o Supabase faz nos objetos que nascem no schema public.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT anon, authenticated, service_role TO current_user;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY,
  email text UNIQUE
);
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
-- No Supabase o schema auth e legivel/executavel pelo usuario logado; no banco
-- descartavel sem isso auth.uid() da "permission denied for schema auth".
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id),
  email text,
  full_name text
);

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'user', 'visitante');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION public.has_role(u uuid, r public.app_role)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM (VALUES
    ('11111111-1111-1111-1111-111111111111'::uuid, 'admin'::public.app_role),
    ('22222222-2222-2222-2222-222222222222'::uuid, 'user'::public.app_role),
    ('44444444-4444-4444-4444-444444444444'::uuid, 'visitante'::public.app_role)) v(uid, papel)
   WHERE v.uid = u AND v.papel = r);
$$;

DO $$ BEGIN
  CREATE TYPE public.notification_type AS ENUM ('info', 'success', 'warning', 'error', 'achievement');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type public.notification_type NOT NULL DEFAULT 'info',
  read boolean NOT NULL DEFAULT false,
  action_url text,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
CREATE POLICY "Users can view their own notifications" ON public.notifications
  FOR SELECT TO public USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications" ON public.notifications
  FOR UPDATE TO public USING (auth.uid() = user_id);
GRANT SELECT, UPDATE ON public.notifications TO authenticated;

CREATE TABLE IF NOT EXISTS public.entregas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_entrega text,
  champions_pedido_id uuid
);

CREATE TABLE IF NOT EXISTS public.coletas (id uuid PRIMARY KEY DEFAULT gen_random_uuid());

CREATE TABLE IF NOT EXISTS public.ocorrencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entrega_id uuid REFERENCES public.entregas(id),
  coleta_id uuid REFERENCES public.coletas(id),
  tipo_ocorrencia text NOT NULL,
  descricao text,
  fotos_urls text[] DEFAULT '{}',
  acao_tomada text,
  resolvida boolean DEFAULT false,
  data_resolucao timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'chefe@promo.test'),
  ('22222222-2222-2222-2222-222222222222', 'logistica@promo.test'),
  ('33333333-3333-3333-3333-333333333333', 'sem-perfil@promo.test'),
  ('44444444-4444-4444-4444-444444444444', 'vendedor@promo.test'),
  ('55555555-5555-5555-5555-555555555555', 'vendedor-sem-login@promo.test')
ON CONFLICT DO NOTHING;
-- O vendedor (4444) tem perfil e login; o 5555 tem login mas nao tem perfil.
INSERT INTO public.profiles (id, email, full_name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'chefe@promo.test', 'Chefe'),
  ('22222222-2222-2222-2222-222222222222', 'logistica@promo.test', 'Logistica'),
  ('44444444-4444-4444-4444-444444444444', 'Vendedor@Promo.test', 'Vendedor da carteira')
ON CONFLICT DO NOTHING;

INSERT INTO public.entregas (id, numero_entrega, champions_pedido_id) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'E-1001', 'dddddddd-0000-0000-0000-000000000001'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'E-1002', 'dddddddd-0000-0000-0000-000000000002')
ON CONFLICT DO NOTHING;

-- A ocorrencia nasce do webhook da transportadora: sem vendedor.
INSERT INTO public.ocorrencias (id, entrega_id, tipo_ocorrencia, descricao)
VALUES ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001',
        'carrier-rodonaves', 'Extravio informado pela transportadora'),
       ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002',
        'RTE-RECUSA-NF-900', 'NF recusada no destino')
ON CONFLICT DO NOTHING;



-- As migrations da E699 (a da 01/01 e a desta devolucao) entram aqui, na mesma
-- transacao do teste: e o codigo da main sendo exercitado contra a estrutura acima.
\ir ../migrations/20270101010000_e699_ocorrencia_vira_tarefa.sql
\ir ../migrations/20270101190000_e699_vendedor_da_ocorrencia.sql

-- 0) A ocorrencia nasce sem vendedor. O selo e so da Logistica: usuario de outro
--    time recebe lista vazia (a funcao nao passa por cima da RLS para qualquer um).
DO $$
DECLARE v integer;
BEGIN
  SET LOCAL request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
  SELECT count(*) INTO v FROM public.ocorrencias_sem_vendedor();
  IF v <> 0 THEN RAISE EXCEPTION 'FALHOU: sem papel de logistica o selo deveria vir vazio, listou %', v; END IF;
  SET LOCAL request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
  SELECT count(*) INTO v FROM public.ocorrencias_sem_vendedor();
  IF v <> 2 THEN RAISE EXCEPTION 'FALHOU: selo sem vendedor deveria listar 2 para a logistica, listou %', v; END IF;
  RESET request.jwt.claim.sub;
END $$;

-- 1) A Logistica abre a tarefa sem vendedor vinculado: responsavel e prazo gravados,
--    nenhum aviso inventado.
SET ROLE authenticated;
SET request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT (public.ocorrencia_abrir_tarefa('bbbbbbbb-0000-0000-0000-000000000001'::uuid, NULL::uuid, 48)).responsavel_id;
DO $$
DECLARE v integer;
BEGIN
  SELECT count(*) INTO v FROM public.notifications;
  IF v <> 0 THEN RAISE EXCEPTION 'FALHOU: sem vendedor nao pode haver aviso, houve %', v; END IF;
END $$;
RESET ROLE;

-- 2) Vinculo manual: a Logistica diz quem e o vendedor (perfil 4444).
--    ALogistica vincula na ocorrencia 1; a ocorrencia 2 nasce sem vendedor para
--    provar que abrir com `p_vendedor_id` ja avisa e que o vinculo automatico
--    ainda tem o que resolver depois.
SET ROLE authenticated;
SET request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT public.ocorrencia_vendedor_definir('bbbbbbbb-0000-0000-0000-000000000001',
                                           '44444444-4444-4444-4444-444444444444') AS vinculadas;
RESET ROLE;

DO $$
DECLARE v_vend uuid; v_user uuid; v_motivo text;
BEGIN
  SELECT vendedor_id INTO v_vend FROM public.ocorrencias WHERE id = 'bbbbbbbb-0000-0000-0000-000000000001';
  SELECT user_id, metadata->>'motivo' INTO v_user, v_motivo
    FROM public.notifications WHERE metadata->>'ocorrencia_id' = 'bbbbbbbb-0000-0000-0000-000000000001';
  IF v_vend IS DISTINCT FROM '44444444-4444-4444-4444-444444444444'::uuid THEN
    RAISE EXCEPTION 'FALHOU: vendedor nao gravado na ocorrencia (%)', v_vend;
  END IF;
  IF v_user IS DISTINCT FROM v_vend THEN
    RAISE EXCEPTION 'FALHOU: aviso foi para % e o vendedor e %', v_user, v_vend;
  END IF;
  IF v_motivo <> 'tarefa_aberta' THEN
    RAISE EXCEPTION 'FALHOU: motivo do aviso e %', v_motivo;
  END IF;
END $$;

-- 3) O vendedor le o aviso na sessao dele (RLS de notifications).
SET ROLE authenticated;
SET request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
SELECT count(*) AS avisos_do_vendedor FROM public.notifications;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.notifications) <> 1 THEN
    RAISE EXCEPTION 'FALHOU: o vendedor deveria ver 1 aviso';
  END IF;
END $$;
RESET ROLE;

-- 4) Ninguem fora da Logistica vincula vendedor.
SET ROLE authenticated;
SET request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
DO $$
DECLARE v_erro boolean := false;
BEGIN
  BEGIN
    PERFORM public.ocorrencia_vendedor_definir('bbbbbbbb-0000-0000-0000-000000000001',
                                               '44444444-4444-4444-4444-444444444444');
  EXCEPTION WHEN insufficient_privilege THEN v_erro := true;
  END;
  IF NOT v_erro THEN
    RAISE EXCEPTION 'FALHOU: vendedor vinculou sem papel de logistica';
  END IF;
END $$;
RESET ROLE;

-- 5) Abrir a tarefa JA com o vendedor: o aviso sai na abertura, sem esperar prazo.
SET ROLE authenticated;
SET request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT (public.ocorrencia_abrir_tarefa('bbbbbbbb-0000-0000-0000-000000000002', NULL, 24,
                                       '44444444-4444-4444-4444-444444444444')).vendedor_id;
RESET ROLE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.notifications
       WHERE metadata->>'ocorrencia_id' = 'bbbbbbbb-0000-0000-0000-000000000002'
         AND user_id = '44444444-4444-4444-4444-444444444444') <> 1 THEN
    RAISE EXCEPTION 'FALHOU: abrir a tarefa com vendedor nao avisou';
  END IF;
END $$;

-- 6) Abrir de novo nao duplica o aviso na caixa do vendedor.
SET ROLE authenticated;
SET request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT (public.ocorrencia_abrir_tarefa('bbbbbbbb-0000-0000-0000-000000000002'::uuid, NULL::uuid, 24)).id IS NOT NULL;
RESET ROLE;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.notifications
       WHERE metadata->>'ocorrencia_id' = 'bbbbbbbb-0000-0000-0000-000000000002') <> 1 THEN
    RAISE EXCEPTION 'FALHOU: reabrir duplicou o aviso';
  END IF;
END $$;

-- 7) Vinculo automatico: a ocorrencia 2 (aberta sem vendedor) ganha o vendedor pelo
--    e-mail que o Champions publica; a 1 ja tem vendedor e fica como esta.
UPDATE public.entregas SET champions_vendedor_email = 'vendedor@promo.test'
 WHERE id = 'aaaaaaaa-0000-0000-0000-000000000002';
UPDATE public.ocorrencias SET vendedor_id = NULL
 WHERE id = 'bbbbbbbb-0000-0000-0000-000000000002';
DO $$
DECLARE v jsonb;
BEGIN
  v := public.ocorrencia_vinculo_automatico(200);
  IF (v->>'vinculadas')::int <> 1 THEN
    RAISE EXCEPTION 'FALHOU: vinculo automatico deveria pegar 1, pegou %', v;
  END IF;
  IF (SELECT vendedor_id FROM public.ocorrencias
       WHERE id = 'bbbbbbbb-0000-0000-0000-000000000002')
     IS DISTINCT FROM '44444444-4444-4444-4444-444444444444'::uuid THEN
    RAISE EXCEPTION 'FALHOU: vinculo automatico nao gravou o vendedor na ocorrencia 2';
  END IF;
END $$;

-- 8) Prazo estourado: o responsavel e o vendedor ficam sabendo.
UPDATE public.ocorrencias SET prazo_em = now() - interval '10 hours'
 WHERE id = 'bbbbbbbb-0000-0000-0000-000000000001';
DO $$
DECLARE v jsonb;
BEGIN
  v := public.ocorrencia_cobrar_prazo(200);
  IF (v->>'vendedores')::int <> 1 THEN
    RAISE EXCEPTION 'FALHOU: cobranca deveria avisar 1 vendedor, avisou %', v;
  END IF;
END $$;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.notifications
       WHERE metadata->>'ocorrencia_id' = 'bbbbbbbb-0000-0000-0000-000000000001'
         AND metadata->>'motivo' = 'prazo_estourado') <> 1 THEN
    RAISE EXCEPTION 'FALHOU: vendedor nao recebeu o aviso de prazo';
  END IF;
END $$;

-- 9) Encerrar com solucao: resolvida, acao_tomada e encerrada_em gravados; depois
--    nao se abre nem encerra de novo.
SET ROLE authenticated;
SET request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT (public.ocorrencia_encerrar('bbbbbbbb-0000-0000-0000-000000000001',
        'Ressarcido o cliente e reenviado o pedido')).acao_tomada;
RESET ROLE;
DO $$
DECLARE v public.ocorrencias; v_erro boolean := false;
BEGIN
  SELECT * INTO v FROM public.ocorrencias WHERE id = 'bbbbbbbb-0000-0000-0000-000000000001';
  IF v.resolvida IS NOT TRUE OR v.encerrada_em IS NULL
     OR v.acao_tomada IS DISTINCT FROM 'Ressarcido o cliente e reenviado o pedido' THEN
    RAISE EXCEPTION 'FALHOU: encerramento nao gravou solucao';
  END IF;
  BEGIN
    PERFORM public.ocorrencia_encerrar('bbbbbbbb-0000-0000-0000-000000000001', 'de novo');
    RAISE EXCEPTION 'FALHOU: encerrou duas vezes';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN v_erro := true;
  END;
  IF NOT v_erro THEN RAISE EXCEPTION 'FALHOU: encerrou duas vezes'; END IF;
END $$;
RESET ROLE;

-- 10) Depois de vincular e encerrar, o selo de "sem vendedor" zera.
DO $$
BEGIN
  IF (SELECT count(*) FROM public.ocorrencias_sem_vendedor()) <> 0 THEN
    RAISE EXCEPTION 'FALHOU: depois de vincular, ninguem deveria estar sem vendedor';
  END IF;
END $$;

ROLLBACK;
\echo 'E699 VENDEDOR OK'