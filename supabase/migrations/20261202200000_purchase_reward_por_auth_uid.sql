-- Ficha: docs/pendencias/08-04-loja-recompensas.md
--
-- PROBLEMA MEDIDO: a Loja de Recompensas (src/pages/LojaRecompensas.tsx) chama
-- `purchase_reward(p_user_id, p_reward_item_id)`, mas essa funcao teve o EXECUTE
-- revogado de `authenticated` em
-- supabase/migrations/20260711153637_9a5686f4-685e-4db1-b3e6-012d866990bf.sql:45-52
-- e hoje so `postgres` e `service_role` podem executar (medido no catalogo em
-- 2026-12-02: information_schema.routine_privileges para purchase_reward
-- devolve apenas esses dois grantees). Resultado: o entregador acumula moedas e
-- nenhum resgate conclui.
--
-- POR QUE NAO BASTA DAR GRANT NA ASSINATURA ATUAL: ela recebe `p_user_id` por
-- parametro. Com EXECUTE para `authenticated`, qualquer usuario resgataria um
-- premio debitando as moedas de outro (IDOR).
--
-- SOLUCAO (mesmo padrao da ficha 08-01,
-- supabase/migrations/20261202120000_streak_por_auth_uid.sql): uma sobrecarga
-- SEM o parametro de usuario, que resolve o dono pelo `auth.uid()` da sessao e
-- delega a regra de negocio para a versao existente — saldo, estoque, debito,
-- baixa de estoque e registro em reward_purchases continuam sendo os mesmos,
-- sem nenhuma logica reescrita nem duplicada. A versao com `p_user_id`
-- permanece intacta para `service_role` (nenhum consumidor foi removido).
--
-- Rollback: supabase/rollbacks/20261202200000_rollback_purchase_reward_por_auth_uid.sql

CREATE OR REPLACE FUNCTION public.purchase_reward(p_reward_item_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  -- FAIL-CLOSED: sem sessao nao existe dono para debitar.
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'purchase_reward: sem usuario autenticado';
  END IF;

  -- Delega para a versao de duas assinaturas: toda a regra de negocio (lock do
  -- item, disponibilidade, estoque, saldo, debito, insert do resgate) vive la e
  -- nao e duplicada aqui. A chamada roda com o dono da funcao (SECURITY
  -- DEFINER), que tem EXECUTE na versao com p_user_id.
  RETURN public.purchase_reward(v_user_id, p_reward_item_id);
END;
$function$;

COMMENT ON FUNCTION public.purchase_reward(uuid) IS
  'Resgata uma recompensa para o usuario da sessao (auth.uid()) e delega a regra de negocio para purchase_reward(uuid, uuid). Sem parametro de usuario de proposito, para nao permitir gastar as moedas de outra pessoa (ficha 08-04).';

-- Só o usuário autenticado (sobre o próprio saldo) e o service_role.
REVOKE ALL ON FUNCTION public.purchase_reward(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purchase_reward(uuid) TO authenticated, service_role;
