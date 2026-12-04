BEGIN;
-- Volta a versao de 20261202120000_streak_por_auth_uid.sql (zera sequencia quando
-- nao ha data registrada). Reverter reintroduz o defeito da ficha 08-01.
CREATE OR REPLACE FUNCTION public.update_user_streak()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_last_activity date;
  v_new_streak integer;
  v_today date := current_date;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'update_user_streak: sem usuario autenticado';
  END IF;

  SELECT last_activity_date, streak_days INTO v_last_activity, v_new_streak
  FROM user_levels WHERE user_id = v_user_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_last_activity = v_today THEN
    RETURN;
  END IF;

  IF v_last_activity IS NULL THEN
    v_new_streak := 1;
  ELSIF v_today - v_last_activity = 1 THEN
    v_new_streak := COALESCE(v_new_streak, 0) + 1;
  ELSE
    v_new_streak := 1;
  END IF;

  UPDATE user_levels
  SET streak_days = v_new_streak, last_activity_date = v_today, updated_at = now()
  WHERE user_id = v_user_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_user_streak(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_last_activity date;
  v_new_streak integer;
  v_today date := current_date;
BEGIN
  SELECT last_activity_date, streak_days INTO v_last_activity, v_new_streak
  FROM user_levels WHERE user_id = p_user_id;

  IF v_last_activity = v_today THEN RETURN; END IF;

  IF v_last_activity IS NULL THEN
    v_new_streak := 1;
  ELSIF v_today - v_last_activity = 1 THEN
    v_new_streak := v_new_streak + 1;
  ELSE
    v_new_streak := 1;
  END IF;

  UPDATE user_levels
  SET streak_days = v_new_streak, last_activity_date = v_today, updated_at = now()
  WHERE user_id = p_user_id;
END;
$function$;
COMMIT;