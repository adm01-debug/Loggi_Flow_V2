-- Rollback de 20261230090000_e170_arquivar_nao_apagar.sql
--
-- NAO devolve a policy "Allow all for authenticated" (era o defeito da E170).
-- Se for preciso reabrir o gerenciamento, faca com admin: "Admins manage ..." ja cobre.

DROP FUNCTION IF EXISTS public.arquivar_registro(text, uuid, text);

DROP INDEX IF EXISTS public.idx_entregas_deleted_at;
DROP INDEX IF EXISTS public.idx_coletas_deleted_at;
DROP INDEX IF EXISTS public.idx_clientes_deleted_at;
DROP INDEX IF EXISTS public.idx_fornecedores_deleted_at;
DROP INDEX IF EXISTS public.idx_transportadoras_deleted_at;
DROP INDEX IF EXISTS public.idx_ocorrencias_deleted_at;

ALTER TABLE public.entregas DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.entregas DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.coletas DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.coletas DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.clientes DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.clientes DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.fornecedores DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.fornecedores DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.transportadoras DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.transportadoras DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS deleted_at;