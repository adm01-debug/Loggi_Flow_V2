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
$function$
