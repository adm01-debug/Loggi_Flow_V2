-- Rollback de 20261202190500_versiona_mcp_exec.sql (ficha 07-14).
--
-- NAO RODE ISTO NO BANCO OFICIAL (jvfhclubfpxrtrrazrgr). A migration original e NO-OP:
-- ela apenas versiona `public.mcp_exec` / `public.mcp_exec_many` como ja existem hoje, sem
-- alterar nada. Logo nao ha estado anterior para restaurar aqui.
--
-- O unico inverso literal da migration e apagar as duas funcoes, e isso DERRUBA o acesso
-- dos agentes de IA ao banco: sao elas que o MCP "SUPABASE - LOGGI FLOW V2 - MCP" usa para
-- rodar SQL. Depois do DROP, nenhum agente le o banco por MCP ate as funcoes serem
-- recriadas (aplicando de novo a migration 20261202190500_versiona_mcp_exec.sql).
--
-- Use este arquivo apenas num banco recriado do zero onde as duas funcoes NAO deviam
-- existir. Se o objetivo for so fechar o acesso sem apagar nada, prefira revogar o grant:
--   REVOKE EXECUTE ON FUNCTION public.mcp_exec(text, integer) FROM service_role;
--   REVOKE EXECUTE ON FUNCTION public.mcp_exec_many(text[], integer) FROM service_role;

DROP FUNCTION IF EXISTS public.mcp_exec_many(text[], integer);
DROP FUNCTION IF EXISTS public.mcp_exec(text, integer);
