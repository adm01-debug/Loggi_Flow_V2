-- E037: metas do painel executivo passam a ser metas da empresa, gravadas no banco.
--
-- Antes: 95% / 1% / 5% / 48 h / 90% fixos em `DashboardExecutivo.tsx`. `user_panel_preferences`
-- guarda so limiares de SLA por usuario e nao tem onde gravar incidentes nem divergencia.
--
-- Acesso: todo autenticado le; so admin grava; ninguem apaga pela API (exclusao logica por
-- `deleted_at`; meta removida volta ao padrao do sistema). Nada para `anon`.
--
-- Rollback: supabase/rollbacks/20261227160300_rollback_metas_empresa.sql

CREATE TABLE IF NOT EXISTS public.metas_empresa (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  indicador  text        NOT NULL,
  valor      numeric     NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  deleted_at timestamptz,
  -- Uma linha por indicador: gravar de novo uma meta removida reativa a mesma linha.
  CONSTRAINT metas_empresa_indicador_key UNIQUE (indicador),
  CONSTRAINT metas_empresa_indicador_check CHECK (
    indicador IN ('otif', 'incidentes', 'divergencia', 'tempo_coleta', 'ocorrencias_resolvidas')
  ),
  -- `tempo_coleta` e em horas; os demais sao percentuais.
  CONSTRAINT metas_empresa_valor_check CHECK (
    valor >= 0 AND valor <= CASE WHEN indicador = 'tempo_coleta' THEN 8760 ELSE 100 END
  )
);

COMMENT ON TABLE public.metas_empresa IS
  'Metas da empresa usadas no Dashboard Executivo. Leitura: autenticados; escrita: admin.';

-- Quem gravou e quando vem do servidor, nao do que o cliente mandar.
CREATE OR REPLACE FUNCTION public.fn_metas_empresa_carimbo()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_metas_empresa_carimbo() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS metas_empresa_carimbo ON public.metas_empresa;
CREATE TRIGGER metas_empresa_carimbo
  BEFORE INSERT OR UPDATE ON public.metas_empresa
  FOR EACH ROW EXECUTE FUNCTION public.fn_metas_empresa_carimbo();

DROP TRIGGER IF EXISTS audit_log_trigger ON public.metas_empresa;
CREATE TRIGGER audit_log_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.metas_empresa
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

ALTER TABLE public.metas_empresa ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Autenticados leem as metas da empresa" ON public.metas_empresa;
CREATE POLICY "Autenticados leem as metas da empresa" ON public.metas_empresa
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin cadastra meta da empresa" ON public.metas_empresa;
CREATE POLICY "Admin cadastra meta da empresa" ON public.metas_empresa
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "Admin altera meta da empresa" ON public.metas_empresa;
CREATE POLICY "Admin altera meta da empresa" ON public.metas_empresa
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Os privilegios padrao do projeto dao acesso a `anon` e `authenticated`: zera e concede o minimo.
REVOKE ALL ON public.metas_empresa FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.metas_empresa TO authenticated;
GRANT ALL ON public.metas_empresa TO service_role;

NOTIFY pgrst, 'reload schema';
