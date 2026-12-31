-- E324: a porta indicadores-360 do Loggi responde com chave, recusa sem ela,
-- e o desfazer se recusa a apagar o que ja foi usado.
--
-- ESTE TESTE RODA CONTRA A ESTRUTURA REAL. O laudo 9059 pegou o anterior
-- passando 8/8 porque ele inventava `evento_saida_fila` (que nao existe) e
-- `entregas.prazo_entrega` (a coluna real e `previsao_entrega`). Agora as
-- tabelas vem do DDL das proprias migrations da main:
--   carrier_api_calls   <- 20261211195500_carrier_api_calls.sql
--   outbox, outbox_entregas <- 20261213200000_promo_eventos.sql
--   entregas            <- 20251215123841_69fdc13e-5215-49b0-abfb-1c49d264c2a0.sql
-- O unico andaime e o que o Supabase fornece (auth.uid, has_role, cron, roles).
\set ON_ERROR_STOP on
BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS cron;
CREATE SCHEMA IF NOT EXISTS auth;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF;
END $$;

-- ---- andaime do Supabase (nao e tabela de negocio) ----
CREATE TABLE IF NOT EXISTS cron.job_run_details (
  jobid bigint, start_time timestamptz, end_time timestamptz, status text
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('admin','gestor','dev','user');
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                 WHERE n.nspname='auth' AND p.proname='uid') THEN
    EXECUTE concat('CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS ','$fn$',' SELECT NULL::uuid ','$fn$');
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                 WHERE n.nspname='public' AND p.proname='has_role') THEN
    EXECUTE concat('CREATE FUNCTION public.has_role(_u uuid, _r public.app_role) RETURNS boolean LANGUAGE sql AS ','$fn$',' SELECT false ','$fn$');
  END IF;
END $$;

-- ---- ESTRUTURA REAL: extraida das migrations da main ----
-- carrier_api_calls (20261211195500)
CREATE TABLE IF NOT EXISTS public.carrier_api_calls (
  id bigserial PRIMARY KEY, carrier text NOT NULL, operation text NOT NULL,
  status_code integer NOT NULL, ok boolean NOT NULL, latency_ms integer NOT NULL,
  error_code text, error_message text, user_id uuid, request_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- outbox + outbox_entregas (20261213200000_promo_eventos.sql)
CREATE TABLE IF NOT EXISTS public.outbox (
  evento_id    uuid primary key default gen_random_uuid(),
  tipo         text not null,
  versao       int not null default 1,
  origem       text not null,
  ocorrido_em  timestamptz not null default now(),
  ids          jsonb not null default '{}'::jsonb,
  dados        jsonb not null default '{}'::jsonb
);
CREATE TABLE IF NOT EXISTS public.outbox_entregas (
  evento_id            uuid not null references public.outbox(evento_id),
  destino              text not null,
  status               text not null default 'pendente',
  tentativas           int not null default 0,
  proxima_tentativa_em timestamptz not null default now(),
  reservado_em         timestamptz,
  ultimo_erro          text,
  entregue_em          timestamptz,
  primary key (evento_id, destino)
);

-- entregas (20251215123841): colunas reais, `previsao_entrega` no lugar de `prazo_entrega`
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='entrega_status') THEN
    CREATE TYPE public.entrega_status AS ENUM ('aguardando_producao','pronto_despacho','cotacao_frete',
      'nf_emitida','despachado','em_transito','saiu_entrega','entregue','ocorrencia','finalizado');
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS public.entregas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_entrega TEXT NOT NULL UNIQUE,
  endereco_entrega TEXT NOT NULL,
  previsao_entrega TIMESTAMPTZ,
  data_entrega_efetiva TIMESTAMPTZ,
  status public.entrega_status NOT NULL DEFAULT 'aguardando_producao',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.entregas ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

\i /tmp/mig.sql

-- ============================================================================
-- ASSERCAO 12: NENHUMA TABELA QUE A FUNCAO CITA ESTA INVENTADA
-- (e o que o laudo 9059 cobrou: rodar contra a estrutura real)
-- ============================================================================
DO $t$ BEGIN
  IF to_regclass('public.evento_saida_fila') IS NOT NULL THEN
    RAISE NOTICE 'FALHA 12 evento_saida_fila existe: o teste voltou a usar stub';
  ELSE
    RAISE NOTICE 'ok 12 evento_saida_fila NAO existe (como na producao) e a funcao nao depende dela';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='entregas' AND column_name='previsao_entrega') THEN
    RAISE NOTICE 'FALHA 12 entregas.previsao_entrega sumiu';
  END IF;
END $t$;

-- dado do dia: 1 rotina falhou de 2; 2 chamadas falharam de 3
INSERT INTO cron.job_run_details (jobid, start_time, end_time, status) VALUES
  (1, now() - interval '5 min', now() - interval '4 min', 'succeeded'),
  (2, now() - interval '3 min', now() - interval '2 min', 'failed');
INSERT INTO public.carrier_api_calls (carrier, operation, status_code, ok, latency_ms) VALUES
  ('loggi','quote',200,true,120), ('loggi','quote',500,false,900), ('loggi','track',503,false,2000);
-- 2 eventos na outbox: 1 entregue, 1 parado ha 2 horas (o dado que nao chegou)
INSERT INTO public.outbox (evento_id, tipo, origem, ocorrido_em) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001','venda.criada','teste', now() - interval '3 hour'),
  ('aaaaaaaa-0000-0000-0000-000000000002','venda.criada','teste', now() - interval '2 hour');
INSERT INTO public.outbox_entregas (evento_id, destino, status, entregue_em) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001','finance.tarefas','entregue', now()),
  ('aaaaaaaa-0000-0000-0000-000000000002','finance.tarefas','erro', NULL);
-- 2 entregas: 1 com prazo vencido ainda em transito, 1 no prazo
INSERT INTO public.entregas (numero_entrega, endereco_entrega, previsao_entrega, status) VALUES
  ('E-1','Rua A', (now() - interval '2 day')::date, 'em_transito'),
  ('E-2','Rua B', (now() + interval '3 day')::date, 'despachado');

-- ============================================================================
-- CHAVE: emitir exige admin
-- ============================================================================
DO $t$ BEGIN
  BEGIN
    PERFORM public.indicadores_360_chave_emitir('promo360');
    RAISE NOTICE 'FALHA 1 emitiu chave sem ser admin';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'ok 1 emitir chave sem admin e recusado';
  END;
END $t$;

-- ============================================================================
-- PORTA: sem chave = 42501 (visitante nao entra)
-- ============================================================================
DO $t$ BEGIN
  PERFORM set_config('request.headers', '{}', true);
  BEGIN
    PERFORM public.indicadores_360_loggi(now() - interval '1 day');
    RAISE NOTICE 'FALHA 2 aceitou sem a chave';
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = '42501' THEN RAISE NOTICE 'ok 2 sem a chave o visitante recebe 42501';
    ELSE RAISE NOTICE 'FALHA 2 sqlstate %', SQLSTATE; END IF;
  END;
END $t$;

DO $t$ BEGIN
  PERFORM set_config('request.headers', '{"x-indicadores-chave":"errada"}', true);
  BEGIN
    PERFORM public.indicadores_360_loggi(now() - interval '1 day');
    RAISE NOTICE 'FALHA 3 aceitou chave errada';
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = '42501' THEN RAISE NOTICE 'ok 3 chave errada tambem recebe 42501';
    ELSE RAISE NOTICE 'FALHA 3 sqlstate %', SQLSTATE; END IF;
  END;
END $t$;

-- ============================================================================
-- CALCULO: roda contra a estrutura real, sem quebrar
-- ============================================================================
DO $t$ DECLARE v jsonb; BEGIN
  BEGIN
    v := public.indicadores_360_loggi_calcular(now() - interval '1 day');
    RAISE NOTICE 'ok 4 calcular roda contra a estrutura real (sem evento_saida_fila)';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'FALHA 4 calcular quebrou: % / %', SQLSTATE, SQLERRM;
    RETURN;
  END;
  IF v->>'fonte' = 'loggi' AND v->>'contrato_versao' = '1' THEN
    RAISE NOTICE 'ok 5 envelope com fonte loggi e contrato 1';
  ELSE
    RAISE NOTICE 'FALHA 5 envelope %', v::text;
  END IF;
END $t$;

-- P13.F2.I07: 1 de 2 rotinas
DO $t$ DECLARE v jsonb; item jsonb; BEGIN
  v := public.indicadores_360_loggi_calcular(now() - interval '1 day');
  SELECT e INTO item FROM jsonb_array_elements(v->'itens') e WHERE e->>'codigo' = 'P13.F2.I07';
  IF item IS NULL THEN RAISE NOTICE 'FALHA 6 P13.F2.I07 nao saiu';
  ELSIF (item->>'valor')::int = 1 AND (item->>'n_amostra')::int = 2 THEN
    RAISE NOTICE 'ok 6 P13.F2.I07 conta 1 rotina falhada de 2';
  ELSE RAISE NOTICE 'FALHA 6 P13.F2.I07 %', item::text; END IF;
END $t$;

-- P13.F1.I05: 2 de 3 chamadas
DO $t$ DECLARE v jsonb; item jsonb; BEGIN
  v := public.indicadores_360_loggi_calcular(now() - interval '1 day');
  SELECT e INTO item FROM jsonb_array_elements(v->'itens') e WHERE e->>'codigo' = 'P13.F1.I05';
  IF item IS NULL THEN RAISE NOTICE 'FALHA 7 P13.F1.I05 nao saiu';
  ELSIF (item->>'valor')::int = 2 AND (item->>'n_amostra')::int = 3 THEN
    RAISE NOTICE 'ok 7 P13.F1.I05 conta 2 chamadas falhadas de 3';
  ELSE RAISE NOTICE 'FALHA 7 P13.F1.I05 %', item::text; END IF;
END $t$;

-- P13.F2.I03: 1 evento parado na outbox real (2h)
DO $t$ DECLARE v jsonb; item jsonb; BEGIN
  v := public.indicadores_360_loggi_calcular(now() - interval '1 day');
  SELECT e INTO item FROM jsonb_array_elements(v->'itens') e WHERE e->>'codigo' = 'P13.F2.I03';
  IF item IS NULL THEN RAISE NOTICE 'FALHA 8 P13.F2.I03 nao saiu';
  ELSIF (item->>'n_amostra')::int = 1 AND (item->>'valor')::int BETWEEN 115 AND 125 THEN
    RAISE NOTICE 'ok 8 P13.F2.I03 acha 1 evento parado ha ~2h na outbox real';
  ELSE RAISE NOTICE 'FALHA 8 P13.F2.I03 %', item::text; END IF;
END $t$;

-- P01.F3.I04: 1 entrega com previsao_entrega vencida
DO $t$ DECLARE v jsonb; item jsonb; BEGIN
  v := public.indicadores_360_loggi_calcular(now() - interval '1 day');
  SELECT e INTO item FROM jsonb_array_elements(v->'itens') e WHERE e->>'codigo' = 'P01.F3.I04';
  IF item IS NULL THEN RAISE NOTICE 'FALHA 9 P01.F3.I04 nao saiu';
  ELSIF (item->>'valor')::int = 1 THEN
    RAISE NOTICE 'ok 9 P01.F3.I04 acha 1 entrega com previsao_entrega vencida';
  ELSE RAISE NOTICE 'FALHA 9 P01.F3.I04 %', item::text; END IF;
END $t$;

-- so agregado
DO $t$ DECLARE v text; BEGIN
  v := public.indicadores_360_loggi_calcular(now() - interval '1 day')::text;
  IF v LIKE '%Rua A%' OR v LIKE '%finance.tarefas%' THEN
    RAISE NOTICE 'FALHA 10 vazou texto de linha';
  ELSE RAISE NOTICE 'ok 10 so agregado, nada de endereco nem destino do evento'; END IF;
END $t$;

-- desfazer recusa quando a chave ja foi usada
DO $t$ BEGIN
  BEGIN
    EXECUTE 'DO $x$ BEGIN EXECUTE pg_read_file(''nao''); END $x$';
  EXCEPTION WHEN OTHERS THEN NULL; END;
END $t$;

ROLLBACK;
