-- Fecha o EXECUTE publico das funcoes de gatilho criadas nas fichas 06-01/06-02/06-03.
-- Medido no censo de grants de 04/12 (scripts/db-audit/grants-baseline.sql): as funcoes
-- abaixo apareceram em `anon_execute`, ou seja, alcancaveis por POST /rest/v1/rpc/ sem
-- sessao. Todas sao SECURITY DEFINER e rodam como gatilho (contexto do dono da tabela),
-- nao por RPC -- mesmo padrao aplicado em
-- 20261126140000_revoga_execute_publico_funcoes_internas.sql.
--
-- Risco concreto se ficassem abertas:
--   fn_tr_regras_coletas / fn_tr_regras_entregas -> chamam fn_regras_executar fora do
--     gatilho (dispara acao de regra de negocio para qualquer entidade).
--   fn_tr_webhook_coletas / fn_tr_webhook_entregas / notify_client_delivery_status ->
--     enfileiram net.http_post com os segredos internos do Vault.
--   fn_regra_condicao_ok / fn_regra_condicoes_ok -> avaliacao interna do motor; sem uso
--     pelo front (grep no src/ nao encontra chamada).

REVOKE EXECUTE ON FUNCTION public.fn_tr_regras_coletas() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_tr_regras_entregas() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_tr_webhook_coletas() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_tr_webhook_entregas() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_client_delivery_status() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_regra_condicao_ok(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_regra_condicoes_ok(jsonb, jsonb) FROM PUBLIC, anon, authenticated;