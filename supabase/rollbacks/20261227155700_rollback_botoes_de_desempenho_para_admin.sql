-- Volta a deixar as tres funcoes so para service_role (os botoes da tela voltam a falhar).
-- A conferencia de admin em rte_rollup_slo_daily permanece: nao atrapalha o service_role.

REVOKE EXECUTE ON FUNCTION public.rte_rollup_slo_daily(date) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_index_proposal(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.cancel_long_running_query(integer, boolean) FROM authenticated;
