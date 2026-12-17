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
$function$
