-- SEG-04: concessao de conquista passa para o servidor
--
-- CAUSA
-- A varredura generica de "Strict insert" (20260513192139) substituiu as
-- policies de service_role criadas por 20260317222256 ("Backend inserts user
-- achievements" / "Backend inserts user levels", ambas FOR INSERT TO
-- service_role WITH CHECK (true)) por policies FOR INSERT TO authenticated
-- WITH CHECK (auth.uid() IS NOT NULL) nas duas tabelas. Como as policies sao
-- PERMISSIVE e combinam com OR, o efeito pratico foi ABRIR para qualquer
-- usuario autenticado duas tabelas que a auditoria anterior tinha fechado.
--
-- EXPLORACAO
-- Pelo PostgREST direto, qualquer autenticado insere em user_achievements a
-- conquista que quiser para o proprio user_id. useGamification.
-- unlockAchievement (src/hooks/gamification/useGamification.ts:273) pagava
-- xp_reward/coins_reward quando o insert era novo, entao a linha forjada
-- rendia a recompensa sem ter cumprido a conquista. O mesmo vale para uma
-- linha de user_levels com o level/XP/moedas que quiser.
--
-- CONSERTO
-- 1. Fecha o INSERT das duas tabelas de volta para service_role.
-- 2. Para nao quebrar a conquista do onboarding (unico fluxo real que
--    desbloqueia conquista), cria a RPC grant_user_achievement: SECURITY
--    DEFINER, exige que o chamador seja o dono e paga a recompensa da
--    propria linha de public.achievements — nunca um valor vindo do cliente.
--
-- NAO QUEBRA NADA
-- - user_achievements: no cliente so havia o insert de useGamification:273,
--   trocado nesta mesma PR pela RPC.
-- - user_levels: so SELECT (Ranking.tsx:113, useGamification.ts:113) e
--   UPDATE via add_user_xp, que e SECURITY DEFINER e valida o dono.
-- - scripts/seed-catalogo.ts usa service_role.

-- SECURITY DEFINER justificado (ADR 0014): a concessao de conquista precisa
-- escrever em tabelas cujo INSERT foi fechado para service_role e pagar a
-- recompensa da linha de public.achievements. Rodar com os privilegios do
-- dono e a unica forma de o cliente nao poder forjar conquista nem inventar
-- valor de XP/moedas; a autorizacao vem de auth.uid() (dono da conquista) e
-- o search_path fica fixo em public para nao haver sequestro de schema.
CREATE OR REPLACE FUNCTION public.grant_user_achievement(p_achievement_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_xp integer;
  v_coins integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'grant_user_achievement: usuario nao autenticado';
  END IF;

  SELECT xp_reward, coins_reward INTO v_xp, v_coins
  FROM public.achievements
  WHERE id = p_achievement_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'grant_user_achievement: conquista inexistente';
  END IF;

  INSERT INTO public.user_achievements (user_id, achievement_id)
  VALUES (v_user, p_achievement_id)
  ON CONFLICT (user_id, achievement_id) DO NOTHING;

  -- Ja tinha a conquista: nao paga de novo.
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF COALESCE(v_xp, 0) > 0 OR COALESCE(v_coins, 0) > 0 THEN
    PERFORM public.add_user_xp(v_user, COALESCE(v_xp, 0), COALESCE(v_coins, 0));
  END IF;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.grant_user_achievement(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_user_achievement(uuid) TO authenticated;

DROP POLICY IF EXISTS "Strict insert user achievements" ON public.user_achievements;
CREATE POLICY "Backend inserts user achievements" ON public.user_achievements
  FOR INSERT TO service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS "Strict insert user levels" ON public.user_levels;
CREATE POLICY "Backend inserts user levels" ON public.user_levels
  FOR INSERT TO service_role
  WITH CHECK (true);