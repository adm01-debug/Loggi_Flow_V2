-- Reverte 20261207225000 (etapa 024): remove a trilha de alteracao manual de status.
-- As linhas ja gravadas em audit_logs ficam (action = 'status_alterado').
DROP TRIGGER IF EXISTS entregas_audita_status ON public.entregas;
DROP TRIGGER IF EXISTS coletas_audita_status ON public.coletas;
DROP TRIGGER IF EXISTS codigos_rastreio_audita ON public.codigos_rastreio;
DROP INDEX IF EXISTS public.audit_logs_entity_idx;
DROP FUNCTION IF EXISTS public.registrar_alteracao_status();
