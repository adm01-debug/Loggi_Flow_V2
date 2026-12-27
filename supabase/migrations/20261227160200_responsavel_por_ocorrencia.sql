-- =============================================================================
-- Responsavel por ocorrencia (E146).
--
-- O QUE MUDA
--   * `ocorrencias.responsavel_id` (perfil de quem acompanha; opcional).
--   * Indice parcial para a FK e para "minhas ocorrencias".
--   * Policy RESTRICTIVE de INSERT: so admin cria ocorrencia ja com responsavel.
--
-- RLS: quem pode atualizar a ocorrencia continua o mesmo (policy
-- "Admins can update ocorrencias"), logo so admin atribui, troca ou remove. Sem a
-- policy nova, o INSERT (aberto a qualquer autenticado) seria um desvio dessa regra.
-- GRANTs: nenhum novo. A coluna herda os grants de tabela ja existentes e o anon
-- continua sem nenhuma policy em `ocorrencias`.
-- Idempotente. Reversao: supabase/rollbacks/20261227160200_rollback_responsavel_por_ocorrencia.sql
-- =============================================================================

BEGIN;

ALTER TABLE public.ocorrencias
  ADD COLUMN IF NOT EXISTS responsavel_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL;

COMMENT ON COLUMN public.ocorrencias.responsavel_id IS
  'Quem acompanha a ocorrencia. Definido por admin; nao muda quem pode editar ou resolver.';

CREATE INDEX IF NOT EXISTS idx_ocorrencias_responsavel_id
  ON public.ocorrencias (responsavel_id)
  WHERE responsavel_id IS NOT NULL;

DROP POLICY IF EXISTS "Responsavel no insert so por admin" ON public.ocorrencias;
CREATE POLICY "Responsavel no insert so por admin" ON public.ocorrencias
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (responsavel_id IS NULL OR public.has_role(auth.uid(), 'admin'::public.app_role));

NOTIFY pgrst, 'reload schema';

COMMIT;
