-- Rollback de 20261227160300_metas_empresa.sql (E037).
-- O Dashboard Executivo continua funcionando sem a tabela: avisa que as metas da empresa
-- nao estao disponiveis e compara com os valores padrao.
-- As metas cadastradas sao APAGADAS junto; exporte antes se precisar delas
-- (o historico de alteracoes permanece em `audit_logs`).
BEGIN;

DROP TABLE IF EXISTS public.metas_empresa;
DROP FUNCTION IF EXISTS public.fn_metas_empresa_carimbo();

NOTIFY pgrst, 'reload schema';

COMMIT;
