-- E170 (LOG:81) - Arquivar em vez de apagar.
--
-- Causa: a migration 20260517130051_ed84f541 criou
--   "Allow all for authenticated on rules"    ON freight_selection_rules  FOR ALL USING (auth.role() = 'authenticated')
--   "Allow all for authenticated on mappings" ON freight_integration_mappings FOR ALL USING (auth.role() = 'authenticated')
-- e nenhuma migration posterior as removeu. Em RLS as policies somam: a de "Admins manage ..."
-- (20260628122741) nao restringe nada, pois a de "Allow all for authenticated" ja autoriza
-- qualquer usuario logado a dar DELETE/UPDATE/INSERT nas duas tabelas de configuracao de frete.
-- `ocorrencias` tambem nao tinha coluna de arquivamento, embora a policy de DELETE de admin exista.
--
-- Correcao: remove as duas policies abertas e cria colunas de arquivamento + RPC de arquivar
-- com motivo nas tabelas de negocio. Nenhuma tabela de negocio fica com caminho de DELETE.

BEGIN;

-- 1) Fecha as policies abertas que restaram em freight_selection_rules / freight_integration_mappings.
DROP POLICY IF EXISTS "Allow all for authenticated on rules" ON public.freight_selection_rules;
DROP POLICY IF EXISTS "Allow all for authenticated on mappings" ON public.freight_integration_mappings;

-- 2) Reafirma que o gerenciamento e so de admin (a policy original ja existe; recriada para
--    garantir o estado final mesmo se alguma migration tiver sido aplicada fora de ordem).
DROP POLICY IF EXISTS "Admins manage selection rules" ON public.freight_selection_rules;
CREATE POLICY "Admins manage selection rules" ON public.freight_selection_rules
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins manage integration mappings" ON public.freight_integration_mappings;
CREATE POLICY "Admins manage integration mappings" ON public.freight_integration_mappings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3) Arquivamento com motivo, no padrao que as telas ja usam (deleted_at).
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.ocorrencias ADD COLUMN IF NOT EXISTS delete_reason TEXT;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['entregas', 'coletas', 'clientes', 'fornecedores', 'transportadoras', 'ocorrencias']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS delete_reason TEXT', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%I_deleted_at ON public.%I (deleted_at) WHERE deleted_at IS NOT NULL', t, t);
  END LOOP;
END
$$;

-- 4) Arquivar = UPDATE com motivo. Exige motivo (nao apaga sem saber por que) e registra quem.
-- SECURITY DEFINER justificado: a funcao concentra a regra de arquivamento (so admin, motivo
-- obrigatorio, lista fechada de tabelas) e precisa executar o UPDATE mesmo quando a policy de
-- UPDATE da tabela de negocio for mais restritiva; a autorizacao e verificada dentro da funcao
-- com has_role(auth.uid(),'admin') antes de qualquer escrita, e o search_path e fixado.
CREATE OR REPLACE FUNCTION public.arquivar_registro(
  p_tabela text,
  p_id uuid,
  p_motivo text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_linhas integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Apenas administradores podem arquivar registros.'
      USING ERRCODE = '42501';
  END IF;

  IF p_motivo IS NULL OR btrim(p_motivo) = '' THEN
    RAISE EXCEPTION 'Informe o motivo do arquivamento.' USING ERRCODE = '22023';
  END IF;

  IF p_tabela NOT IN ('entregas', 'coletas', 'clientes', 'fornecedores', 'transportadoras', 'ocorrencias') THEN
    RAISE EXCEPTION 'Tabela % nao aceita arquivamento.', p_tabela USING ERRCODE = '22023';
  END IF;

  -- $1/$2 sao parametros do EXECUTE, nao do format(): a string e montada em duas partes
  -- para que o UPDATE mantenha os placeholders intactos.
  EXECUTE 'UPDATE public.' || quote_ident(p_tabela)
       || ' SET deleted_at = now(), deleted_by = auth.uid(), delete_reason = btrim($1)'
       || ' WHERE id = $2 AND deleted_at IS NULL'
    USING p_motivo, p_id;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'Registro % nao encontrado ou ja arquivado.', p_id USING ERRCODE = 'P0002';
  END IF;
END;
$$;

-- `anon` precisa ser revogado pelo nome: o padrao do Supabase concede EXECUTE a ele
-- na criacao da funcao, e o REVOKE FROM PUBLIC sozinho nao tira essa heranca. Sem esta
-- linha, quem nao fez login chama arquivar_registro e arquiva registro (medido na #1526).
REVOKE ALL ON FUNCTION public.arquivar_registro(text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arquivar_registro(text, uuid, text) TO authenticated;

COMMENT ON FUNCTION public.arquivar_registro(text, uuid, text) IS
  'E170/LOG:81 - arquiva (soft delete) com motivo obrigatorio. Registro nunca e apagado definitivamente pela aplicacao.';

COMMIT;