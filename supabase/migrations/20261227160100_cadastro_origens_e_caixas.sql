-- =============================================================================
-- Etapas E137 e E138 — origens de despacho e caixas padrao no banco.
--
-- Antes: CEP e CNPJ de cada origem ficavam no localStorage de cada navegador (e o
-- logout apagava), e as medidas da caixa eram digitadas a cada cotacao.
--
-- Acesso: qualquer usuario autenticado le (quem cota usa); so admin cadastra e
-- altera. Nada para anon. Exclusao e logica (`deleted_at`): sem DELETE para o
-- navegador, nem grant nem policy. Como nas demais tabelas com `deleted_at`, o
-- filtro da linha excluida e da consulta, nao da RLS (docs/SOFT_DELETE_POLICY.md).
--
-- Nenhum dado e semeado: CEP, CNPJ e medidas reais entram pela tela (D38).
--
-- Rollback: supabase/rollbacks/20261227160100_rollback_cadastro_origens_e_caixas.sql
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.origens_despacho (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  uf text NOT NULL,
  cep text NOT NULL,
  cnpj text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  deleted_at timestamp with time zone,
  CONSTRAINT origens_despacho_nome_preenchido CHECK (btrim(nome) <> ''),
  CONSTRAINT origens_despacho_uf_formato CHECK (uf ~ '^[A-Z]{2}$'),
  CONSTRAINT origens_despacho_cep_formato CHECK (cep ~ '^[0-9]{8}$'),
  CONSTRAINT origens_despacho_cnpj_formato CHECK (cnpj ~ '^[0-9]{14}$')
);

COMMENT ON TABLE public.origens_despacho IS
  'Locais de onde a empresa despacha (CEP e CNPJ remetente) para a cotacao de frete. E137.';

CREATE UNIQUE INDEX IF NOT EXISTS origens_despacho_nome_unico
  ON public.origens_despacho (lower(btrim(nome)))
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.caixas_padrao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  comprimento_cm numeric(6,1) NOT NULL,
  largura_cm numeric(6,1) NOT NULL,
  altura_cm numeric(6,1) NOT NULL,
  peso_kg numeric(8,3),
  itens_por_caixa integer,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  deleted_at timestamp with time zone,
  CONSTRAINT caixas_padrao_nome_preenchido CHECK (btrim(nome) <> ''),
  CONSTRAINT caixas_padrao_medidas_positivas
    CHECK (comprimento_cm > 0 AND largura_cm > 0 AND altura_cm > 0),
  CONSTRAINT caixas_padrao_peso_positivo CHECK (peso_kg IS NULL OR peso_kg > 0),
  CONSTRAINT caixas_padrao_itens_positivos
    CHECK (itens_por_caixa IS NULL OR itens_por_caixa > 0)
);

COMMENT ON TABLE public.caixas_padrao IS
  'Caixas padrao que preenchem as medidas na cotacao de frete. E138.';
COMMENT ON COLUMN public.caixas_padrao.peso_kg IS
  'Peso de um volume pronto para envio (caixa com o conteudo), usado na cotacao.';
COMMENT ON COLUMN public.caixas_padrao.itens_por_caixa IS
  'Quantos itens cabem (referencia), usado para sugerir a caixa pela quantidade.';

CREATE UNIQUE INDEX IF NOT EXISTS caixas_padrao_nome_unico
  ON public.caixas_padrao (lower(btrim(nome)))
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS origens_despacho_updated_at ON public.origens_despacho;
CREATE TRIGGER origens_despacho_updated_at
  BEFORE UPDATE ON public.origens_despacho
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS caixas_padrao_updated_at ON public.caixas_padrao;
CREATE TRIGGER caixas_padrao_updated_at
  BEFORE UPDATE ON public.caixas_padrao
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS audit_log_trigger ON public.origens_despacho;
CREATE TRIGGER audit_log_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.origens_despacho
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

DROP TRIGGER IF EXISTS audit_log_trigger ON public.caixas_padrao;
CREATE TRIGGER audit_log_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.caixas_padrao
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

ALTER TABLE public.origens_despacho ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caixas_padrao ENABLE ROW LEVEL SECURITY;

-- Os privilegios padrao do schema dao SELECT ao anon e DELETE ao authenticated:
-- zera e concede so o que a tela usa.
REVOKE ALL ON public.origens_despacho FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.caixas_padrao FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.origens_despacho TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.caixas_padrao TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.origens_despacho TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.caixas_padrao TO service_role;

DROP POLICY IF EXISTS "Autenticado le origens de despacho" ON public.origens_despacho;
CREATE POLICY "Autenticado le origens de despacho"
  ON public.origens_despacho FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin cadastra origens de despacho" ON public.origens_despacho;
CREATE POLICY "Admin cadastra origens de despacho"
  ON public.origens_despacho FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admin altera origens de despacho" ON public.origens_despacho;
CREATE POLICY "Admin altera origens de despacho"
  ON public.origens_despacho FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Autenticado le caixas padrao" ON public.caixas_padrao;
CREATE POLICY "Autenticado le caixas padrao"
  ON public.caixas_padrao FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin cadastra caixas padrao" ON public.caixas_padrao;
CREATE POLICY "Admin cadastra caixas padrao"
  ON public.caixas_padrao FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admin altera caixas padrao" ON public.caixas_padrao;
CREATE POLICY "Admin altera caixas padrao"
  ON public.caixas_padrao FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

NOTIFY pgrst, 'reload schema';
