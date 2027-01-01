-- E710: a Logistica planeja o frete E UMA TAREFA. Estrutura minima do teste.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY);
DO $$ BEGIN CREATE TYPE public.app_role AS ENUM ('admin', 'user', 'visitante'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS public.profiles (id uuid PRIMARY KEY, papel public.app_role);
CREATE OR REPLACE FUNCTION public.has_role(u uuid, r public.app_role) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u AND p.papel = r);
$$;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN new.updated_at = now(); RETURN new; END $$;

CREATE TABLE IF NOT EXISTS public.evento_inbox (
  evento_id uuid PRIMARY KEY, tipo text NOT NULL, origem text, ocorrido_em timestamptz,
  ids jsonb NOT NULL DEFAULT '{}'::jsonb, dados jsonb NOT NULL DEFAULT '{}'::jsonb,
  recebido_em timestamptz NOT NULL DEFAULT now(), processado_em timestamptz, motivo text
);
CREATE TABLE IF NOT EXISTS public.clientes (id uuid PRIMARY KEY, razao_social text, nome_fantasia text);
CREATE TABLE IF NOT EXISTS public.transportadoras (id uuid PRIMARY KEY, nome_fantasia text);
CREATE TABLE IF NOT EXISTS public.entregas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  champions_pedido_id text, cliente_id uuid, deleted_at timestamptz, status text,
  nf_remessa text, endereco_entrega text, peso_kg numeric, volumes integer,
  valor_nf numeric, cnpj_destinatario text, transportadora_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
