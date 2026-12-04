BEGIN;

-- Ficha 08-01: a sequencia de dias so pode recomecar quando o historico prova que
-- ela quebrou. "last_activity_date nulo" significa "nao ha data registrada", nao
-- "usuaria nunca entrou": 3 dos 7 usuarios tem streak_days preenchido e data nula,
-- e a versao anterior zerava a sequencia deles na primeira chamada.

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
  -- FAIL-CLOSED: sem sessao nao ha sequencia para atualizar.
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'update_user_streak: sem usuario autenticado';
  END IF;

  SELECT last_activity_date, streak_days INTO v_last_activity, v_new_streak
  FROM user_levels WHERE user_id = v_user_id;

  -- Linha ainda nao existe (usuario sem nivel): nada a fazer.
  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Ja contado hoje: idempotente no mesmo dia.
  IF v_last_activity = v_today THEN
    RETURN;
  END IF;

  IF v_last_activity IS NULL THEN
    -- Sem data registrada: preserva a sequencia ja exibida e so marca o dia.
    v_new_streak := COALESCE(NULLIF(v_new_streak, 0), 1);
  ELSIF v_today - v_last_activity = 1 THEN
    v_new_streak := COALESCE(NULLIF(v_new_streak, 0), 0) + 1;
  ELSE
    -- Faltou um dia ou mais: a sequencia recomeca.
    v_new_streak := 1;
  END IF;

  UPDATE user_levels
  SET streak_days = v_new_streak,
      last_activity_date = v_today,
      updated_at = now()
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

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_last_activity = v_today THEN
    RETURN;
  END IF;

  IF v_last_activity IS NULL THEN
    v_new_streak := COALESCE(NULLIF(v_new_streak, 0), 1);
  ELSIF v_today - v_last_activity = 1 THEN
    v_new_streak := COALESCE(NULLIF(v_new_streak, 0), 0) + 1;
  ELSE
    v_new_streak := 1;
  END IF;

  UPDATE user_levels
  SET streak_days = v_new_streak, last_activity_date = v_today, updated_at = now()
  WHERE user_id = p_user_id;
END;
$function$;

-- Permissoes preservadas: so authenticated na versao sem parametro (auth.uid()),
-- so service_role na versao com parametro.
REVOKE ALL ON FUNCTION public.update_user_streak() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_user_streak() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.update_user_streak(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_user_streak(uuid) TO service_role;

COMMIT;