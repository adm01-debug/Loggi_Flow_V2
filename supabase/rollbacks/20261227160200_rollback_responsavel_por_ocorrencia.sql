-- Rollback de 20261227160200_responsavel_por_ocorrencia.sql.
-- ATENCAO: apaga a coluna e, com ela, as atribuicoes feitas. O historico de cada
-- mudanca fica em `audit_logs` (gatilho audit_log_trigger de `ocorrencias`).
-- A tela volta sozinha ao comportamento anterior quando a coluna some.
BEGIN;

DROP POLICY IF EXISTS "Responsavel no insert so por admin" ON public.ocorrencias;
DROP INDEX IF EXISTS public.idx_ocorrencias_responsavel_id;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS responsavel_id;

NOTIFY pgrst, 'reload schema';

COMMIT;
