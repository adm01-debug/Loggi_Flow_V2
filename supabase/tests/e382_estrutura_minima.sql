-- E382: estrutura minima do teste, montada a mao (o banco descartavel nao tem Supabase).
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- A policy da 060000 usa auth.uid(): o descartavel nao tem o schema auth.
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT null::uuid $$;
CREATE OR REPLACE FUNCTION public.pode_ler_dado_sensivel(p_usuario uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT true $$;
-- Despacho do operador (20261215160000). Desde a E382 ela confere o parcial antes
-- de gravar; a chamada a trava fica para quando a migration tiver criado a funcao.
CREATE OR REPLACE FUNCTION public.loggi_confirmar_despacho(
  p_entrega_id uuid, p_despacho_limite date, p_motivo_codigo text default null
) RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  IF to_regprocedure('public.loggi_travar_parcial_sem_autorizacao(uuid)') IS NOT NULL THEN
    PERFORM public.loggi_travar_parcial_sem_autorizacao(p_entrega_id);
  END IF;
  RETURN true;
END $$;

CREATE TABLE IF NOT EXISTS public.evento_inbox (
  evento_id uuid PRIMARY KEY, tipo text NOT NULL, origem text, ocorrido_em timestamptz,
  ids jsonb NOT NULL DEFAULT '{}'::jsonb, dados jsonb NOT NULL DEFAULT '{}'::jsonb,
  recebido_em timestamptz NOT NULL DEFAULT now(), processado_em timestamptz, motivo text
);
CREATE TABLE IF NOT EXISTS public.evento_inbox_erros (
  id bigserial PRIMARY KEY, evento_id uuid, resolvido_em timestamptz
);
CREATE TABLE IF NOT EXISTS public.entregas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  champions_pedido_id text,
  deleted_at timestamptz,
  status text,
  data_despacho timestamptz,
  data_entrega_efetiva timestamptz,
  nf_remessa text,
  codigo_rastreamento text,
  comprovante_entrega_url text,
  recebedor text,
  finance_nf_id uuid,
  transportadora_id uuid,
  despacho_limite date,
  despacho_limite_motivo text,
  despacho_limite_confirmado_em timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.entrega_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entrega_id uuid NOT NULL REFERENCES public.entregas(id),
  champions_item_id text NOT NULL,
  quantidade numeric NOT NULL CHECK (quantidade > 0),
  peso_kg numeric,
  UNIQUE (entrega_id, champions_item_id)
);
CREATE OR REPLACE FUNCTION public.loggi_registrar_falha(p_tipo text, p_chave text, p_motivo text)
RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;
CREATE OR REPLACE FUNCTION public.loggi_vincular_nf_autorizada(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_vincular_romaneio(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_aplicar_prazo_iniciado(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_criar_entrega_do_pedido(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_criar_coleta_da_compra(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_planejar_coleta_autorizada(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
COMMIT;
