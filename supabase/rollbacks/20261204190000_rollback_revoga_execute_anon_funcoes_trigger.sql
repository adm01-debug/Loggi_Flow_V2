-- Rollback: volta ao estado anterior (EXECUTE concedido a PUBLIC, como veio do
-- CREATE FUNCTION por padrao). Nao recria funcao nem gatilho: eles nao mudam aqui.
GRANT EXECUTE ON FUNCTION public.fn_tr_regras_coletas() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_tr_regras_entregas() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_tr_webhook_coletas() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_tr_webhook_entregas() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.notify_client_delivery_status() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_regra_condicao_ok(jsonb, jsonb) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_regra_condicoes_ok(jsonb, jsonb) TO PUBLIC;