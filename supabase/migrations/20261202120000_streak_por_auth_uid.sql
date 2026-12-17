-- Ficha: docs/pendencias/08-01-streak.md
--
-- PROBLEMA MEDIDO: a tela mostra "N dias" de sequência (Header.tsx, Ranking.tsx,
-- Profile.tsx) e `streak_days` nunca sobe. A função `public.update_user_streak(uuid)`
-- existe e a lógica está correta, mas:
--   1. só tem EXECUTE para `service_role` (medido em
--      origin/contexto:docs/contexto/supabase/functions.md), então a chamada do
--      front devolvia 403 — e `authService.updateStreak` passou a só gravar
--      `last_activity_date`, sem tocar `streak_days`;
--   2. recebe `p_user_id` por parâmetro. Dar EXECUTE dessa versão a
--      `authenticated` seria IDOR: qualquer usuário mexeria na sequência de
--      outro.
--
-- SOLUÇÃO: uma sobrecarga SEM parâmetro que usa `auth.uid()`. O usuário só
-- consegue atualizar a própria sequência, e aí o EXECUTE para `authenticated` é
-- seguro. A versão com `p_user_id` continua existindo para `service_role`
-- (nenhum consumidor foi removido).
--
-- Rollback: supabase/rollbacks/20261202120000_rollback_streak_por_auth_uid.sql

CREATE OR REPLACE FUNCTION public.update_user_streak()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_last_activity date;
  v_today date := current_date;
  v_new_streak integer;
BEGIN
  -- FAIL-CLOSED: sem sessão não há sequência para atualizar.
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'update_user_streak: sem usuario autenticado';
  END IF;

  SELECT last_activity_date, streak_days INTO v_last_activity, v_new_streak
  FROM user_levels WHERE user_id = v_user_id;

  -- Linha ainda não existe (usuário sem nível): nada a fazer.
  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Já contado hoje: idempotente no mesmo dia.
  IF v_last_activity = v_today THEN
    RETURN;
  END IF;

  IF v_last_activity IS NULL THEN
    v_new_streak := 1;
  ELSIF v_today - v_last_activity = 1 THEN
    v_new_streak := COALESCE(v_new_streak, 0) + 1;
  ELSE
    -- Faltou um dia ou mais: a sequência recomeça.
    v_new_streak := 1;
  END IF;

  UPDATE user_levels
  SET streak_days = v_new_streak,
      last_activity_date = v_today,
      updated_at = now()
  WHERE user_id = v_user_id;
END;
$function$;

COMMENT ON FUNCTION public.update_user_streak() IS
  'Atualiza a sequencia de dias do usuario da sessao (auth.uid()). SECURITY DEFINER porque escreve em user_levels, que o usuario nao altera direto; sem parametro de proposito, para nao permitir mexer na sequencia de outro usuario (ficha 08-01).';

-- Só o usuário autenticado (na própria linha) e o service_role.
REVOKE ALL ON FUNCTION public.update_user_streak() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_user_streak() TO authenticated, service_role;
