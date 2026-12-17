-- =============================================================================
-- add_user_xp passa a exigir que o chamador seja o dono do XP
-- =============================================================================
-- Achado #1 da auditoria exaustiva de 2026-12-05 (ficha 02-13, que se dizia
-- RESOLVIDO): add_user_xp(p_user_id, p_xp_amount, p_coins_amount) e
-- SECURITY DEFINER, grant EXECUTE para `authenticated`, e nunca comparava
-- p_user_id com quem chamou. Qualquer usuario logado podia chamar o RPC
-- diretamente (fora da UI) com o user_id de outra conta e creditar XP/moeda
-- livremente -- moeda essa trocavel na loja de recompensas (purchase_reward).
--
-- purchase_reward ja usa o padrao correto (wrapper de 1 argumento que le
-- auth.uid() e delega para a versao com p_user_id, sem grant direto na
-- versao de 2 argumentos para `authenticated`). add_user_xp so tem uma
-- assinatura e um unico call site (useGamification.ts:210, sempre com o
-- proprio userId da sessao) e nenhuma function do banco a chama -- reescrever
-- para 2 funcoes seria troca de contrato sem necessidade.
--
-- Fix minimo: falha se auth.uid() existir (chamada via PostgREST, papel
-- `authenticated`) e for diferente de p_user_id. service_role/postgres (sem
-- JWT, auth.uid() nulo) continuam podendo passar qualquer p_user_id, para uma
-- futura automacao server-side nao ficar bloqueada.
--
-- SECURITY DEFINER justificado: precisa de SECURITY DEFINER para gravar em
-- user_levels independente de RLS (como antes); o que muda e so o novo
-- IF que compara auth.uid() com p_user_id para impedir que um usuario
-- autenticado credite XP/moeda em outra conta via RPC direto.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.add_user_xp(
  p_user_id uuid,
  p_xp_amount integer,
  p_coins_amount integer DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_new_total_xp integer;
  v_new_level integer;
BEGIN
  IF p_xp_amount < 0 OR p_coins_amount < 0 THEN
    RAISE EXCEPTION 'XP and coins amounts must be non-negative';
  END IF;

  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'add_user_xp: p_user_id nao corresponde ao usuario autenticado';
  END IF;

  UPDATE user_levels
  SET
    current_xp = current_xp + p_xp_amount,
    total_xp = total_xp + p_xp_amount,
    coins = coins + p_coins_amount,
    level = calculate_level(total_xp + p_xp_amount),
    updated_at = now()
  WHERE user_id = p_user_id;
END;
$function$;
