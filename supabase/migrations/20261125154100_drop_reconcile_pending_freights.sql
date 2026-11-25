-- Etapa 070 - remove a RPC de demonstracao public.reconcile_pending_freights (achado A-08)
-- Ela faz UPDATE em public.freights, tabela que nenhuma migration cria (to_regclass devolve NULL),
-- e o proprio corpo admite "Simula uma logica de reconciliacao real".
-- O EXECUTE ja foi revogado de authenticated em tres migrations e nao existe chamador no codigo.
-- Decisao do dono registrada em docs/qa/05-PROGRESSO.md: remover.
DROP FUNCTION IF EXISTS public.reconcile_pending_freights();