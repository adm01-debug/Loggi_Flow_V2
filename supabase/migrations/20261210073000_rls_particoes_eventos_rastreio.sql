-- =============================================================================
-- Fecha RLS nas particoes ja existentes de eventos_rastreio (etapa 015)
-- =============================================================================
-- Medido em 2026-12-10, ao vivo: a migration 20261207212000 criou as 14
-- particoes manuais num loop que nunca chamou ENABLE ROW LEVEL SECURITY nem
-- as policies do pai. Resultado confirmado por information_schema/pg_tables:
-- anon tem SELECT e authenticated tem INSERT/UPDATE/DELETE igual ao pai (grant
-- padrao do Supabase, igual em rastreamento_historico), mas sem RLS nenhuma
-- particao filtra nada — anon le qualquer linha, qualquer authenticated
-- escreve, furando "Authenticated can read eventos_rastreio" (so leitura) e
-- "Admins can write eventos_rastreio" (escrita so admin) do pai. Tabela tem 0
-- linhas hoje (etapa 015 ainda sem consumidor de produto), mas o furo fica
-- real no primeiro INSERT.
--
-- ensure_monthly_partition() (chamada pelo cron da etapa 051) tambem nao tem
-- ramo para eventos_rastreio: toda particao futura nasceria com RLS ligada
-- (a linha ENABLE e incondicional) mas zero policy — nega tudo, inclusive
-- para o admin. Corrigido junto para nao repetir o problema todo mes.

DO $$
DECLARE
  v_inicio date := date_trunc('month', now() - interval '1 month')::date;
  v_nome text;
BEGIN
  FOR i IN 0..13 LOOP
    v_nome := 'eventos_rastreio_y' || to_char(v_inicio + (i || ' month')::interval, 'YYYYMM');

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_nome);

    EXECUTE format(
      'DROP POLICY IF EXISTS "Authenticated can read eventos_rastreio" ON public.%I',
      v_nome
    );
    EXECUTE format(
      'CREATE POLICY "Authenticated can read eventos_rastreio" ON public.%I FOR SELECT TO authenticated USING (true)',
      v_nome
    );

    EXECUTE format(
      'DROP POLICY IF EXISTS "Admins can write eventos_rastreio" ON public.%I',
      v_nome
    );
    EXECUTE format(
      'CREATE POLICY "Admins can write eventos_rastreio" ON public.%I FOR ALL TO authenticated USING (public.has_role(auth.uid(), ''admin''::app_role)) WITH CHECK (public.has_role(auth.uid(), ''admin''::app_role))',
      v_nome
    );
  END LOOP;
END;
$$;

-- SECURITY DEFINER justificado: precisa criar policy e ligar RLS em tabela
-- que RLS protege (acao de DDL dentro da funcao, nao de dado).
CREATE OR REPLACE FUNCTION public.ensure_monthly_partition(p_parent text, p_year integer, p_month integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_child text;
  v_start date;
  v_end date;
BEGIN
  v_start := make_date(p_year, p_month, 1);
  v_end := (v_start + INTERVAL '1 month')::date;
  v_child := format('%s_y%sm%s', p_parent, p_year, lpad(p_month::text, 2, '0'));

  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = v_child
  ) THEN
    EXECUTE format(
      'CREATE TABLE public.%I PARTITION OF public.%I FOR VALUES FROM (%L) TO (%L)',
      v_child, p_parent, v_start, v_end
    );
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_child);

    IF p_parent = 'audit_logs' THEN
      -- etapa 32: autovacuum agressivo padronizado nas particoes de audit_logs
      EXECUTE format('ALTER TABLE public.%I SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.02)', v_child);
      -- auditoria 2026-09-02: particao sem policy = RLS nega tudo em consulta direta; espelha as irmas
      EXECUTE format(
        'CREATE POLICY "Admins view audit logs" ON public.%I FOR SELECT TO authenticated USING (public.has_role(auth.uid(), ''admin''::app_role))',
        v_child
      );
      EXECUTE format(
        'CREATE POLICY "Authenticated insert audit logs" ON public.%I FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL)',
        v_child
      );
    END IF;

    IF p_parent = 'rastreamento_historico' THEN
      EXECUTE format(
        'CREATE POLICY "Admins can view tracking history y%sm%s" ON public.%I FOR SELECT TO authenticated USING (public.has_role(auth.uid(), ''admin''::app_role))',
        p_year, lpad(p_month::text,2,'0'), v_child
      );
      EXECUTE format(
        'CREATE POLICY "Authenticated can insert tracking data" ON public.%I FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL)',
        v_child
      );
    END IF;

    IF p_parent = 'eventos_rastreio' THEN
      -- auditoria 2026-12-10: particao sem policy = RLS nega tudo (inclusive
      -- admin); espelha as duas policies do pai (20261207212000).
      EXECUTE format(
        'CREATE POLICY "Authenticated can read eventos_rastreio" ON public.%I FOR SELECT TO authenticated USING (true)',
        v_child
      );
      EXECUTE format(
        'CREATE POLICY "Admins can write eventos_rastreio" ON public.%I FOR ALL TO authenticated USING (public.has_role(auth.uid(), ''admin''::app_role)) WITH CHECK (public.has_role(auth.uid(), ''admin''::app_role))',
        v_child
      );
    END IF;
  END IF;

  RETURN v_child;
END;
$function$;
