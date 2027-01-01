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
  UPDATE public.entregas
     SET status = 'despachado', data_despacho = now(), updated_at = now()
   WHERE id = p_entrega_id;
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

CREATE TABLE IF NOT EXISTS public.transportadoras (id uuid PRIMARY KEY, nome_fantasia text);
CREATE TABLE IF NOT EXISTS public.outbox (
  id bigserial PRIMARY KEY, tipo text NOT NULL, chave_unica text, dados jsonb,
  criado_em timestamptz NOT NULL DEFAULT now()
);
-- A producao (20261213200000) e chave unica por (tipo, chave_unica): o mesmo
-- pedido pode publicar despachado E entregue com a mesma chave de negocio.
CREATE UNIQUE INDEX IF NOT EXISTS outbox_tipo_chave_idx
  ON public.outbox (tipo, chave_unica) WHERE chave_unica IS NOT NULL;
CREATE OR REPLACE FUNCTION public.eventos_publicar(
  p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave text, p_versao int
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.outbox (tipo, chave_unica, dados)
  VALUES (p_tipo, p_chave, p_dados)
  ON CONFLICT (tipo, chave_unica) DO NOTHING;
END $$;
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
CREATE TABLE IF NOT EXISTS public.evento_publicacao_falha (
  id bigserial PRIMARY KEY, evento_id uuid, tipo text NOT NULL, chave_negocio text,
  origem text, motivo text NOT NULL, criado_em timestamptz NOT NULL DEFAULT now()
);
-- Corpo do ar (20261215132000): registra o motivo sem duplicar a cada toque.
CREATE OR REPLACE FUNCTION public.loggi_registrar_falha(p_tipo text, p_chave text, p_motivo text)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
  SELECT p_tipo, p_chave, 'loggi_flow', p_motivo
   WHERE NOT EXISTS (
     SELECT 1 FROM public.evento_publicacao_falha f
      WHERE f.tipo = p_tipo
        AND f.chave_negocio IS NOT DISTINCT FROM p_chave
        AND f.origem = 'loggi_flow'
        AND f.motivo = p_motivo
   );
$$;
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

-- loggi_entrega_total (20261215132000): assinatura real, para o gatilho conferir
-- o ultimo despacho do pedido. Sem ela a assinatura (uuid,text) nao resolve e a
-- publicacao quebra silenciosa (gatilho engole excecao).
CREATE OR REPLACE FUNCTION public.loggi_entrega_total(p_entrega_id uuid, p_pedido_id text)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.entregas e
     WHERE e.champions_pedido_id = p_pedido_id
       AND e.id <> p_entrega_id
       AND e.deleted_at IS NULL
       AND e.status IN ('aguardando_producao', 'pronto_despacho', 'cotacao_frete',
                        'nf_emitida', 'despachado', 'em_transito', 'saiu_entrega',
                        'ocorrencia'));
$$;
