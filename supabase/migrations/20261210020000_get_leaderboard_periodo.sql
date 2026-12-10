-- Ficha 02-08: get_leaderboard recebe period_filter desde a assinatura atual
-- (Args: limit_count, period_filter), mas o corpo sempre ordenava/filtrava
-- por total_xp vitalicio, ignorando o periodo. Ranking "semanal"/"mensal" na
-- UI era so o ranking de sempre com quem nao tinha atividade incluido.
--
-- audit_logs ja registra toda UPDATE em user_levels (audit_log_trigger),
-- com old_data/new_data em jsonb — soma do delta de total_xp nesse log no
-- periodo pedido vira o XP realmente ganho na janela, sem precisar de tabela
-- nova.
--
-- SECURITY DEFINER justificado: mantido do original (ja era SECURITY DEFINER)
-- para ler audit_logs e user_levels/profiles de todos os usuarios no ranking
-- publico, sem expor essas tabelas via RLS direta ao chamador.
CREATE OR REPLACE FUNCTION public.get_leaderboard(
  limit_count integer DEFAULT 100,
  period_filter text DEFAULT 'all'::text
)
RETURNS TABLE(
  user_id uuid,
  full_name text,
  avatar_url text,
  total_xp integer,
  level integer,
  coins integer,
  streak_days integer,
  achievements_count bigint,
  rank bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  period_start timestamptz;
BEGIN
  period_start := CASE period_filter
    WHEN 'weekly' THEN now() - interval '7 days'
    WHEN 'monthly' THEN now() - interval '30 days'
    ELSE NULL
  END;

  IF period_start IS NULL THEN
    RETURN QUERY
    SELECT
      ul.user_id,
      COALESCE(p.full_name, 'Usuário') as full_name,
      p.avatar_url,
      ul.total_xp,
      ul.level,
      ul.coins,
      ul.streak_days,
      COALESCE(ac.achievement_count, 0) as achievements_count,
      ROW_NUMBER() OVER (ORDER BY ul.total_xp DESC) as rank
    FROM user_levels ul
    LEFT JOIN profiles p ON p.id = ul.user_id
    LEFT JOIN (
      SELECT ua.user_id, COUNT(*) as achievement_count
      FROM user_achievements ua
      GROUP BY ua.user_id
    ) ac ON ac.user_id = ul.user_id
    WHERE ul.total_xp > 0
    ORDER BY ul.total_xp DESC
    LIMIT limit_count;
  ELSE
    RETURN QUERY
    WITH xp_no_periodo AS (
      SELECT
        (al.new_data->>'user_id')::uuid as uid,
        SUM(
          COALESCE((al.new_data->>'total_xp')::integer, 0)
          - COALESCE((al.old_data->>'total_xp')::integer, 0)
        )::integer as xp_ganho
      FROM audit_logs al
      WHERE al.table_name = 'user_levels'
        AND al.action = 'UPDATE'
        AND al.created_at >= period_start
      GROUP BY (al.new_data->>'user_id')::uuid
    )
    SELECT
      ul.user_id,
      COALESCE(p.full_name, 'Usuário') as full_name,
      p.avatar_url,
      COALESCE(xp.xp_ganho, 0) as total_xp,
      ul.level,
      ul.coins,
      ul.streak_days,
      COALESCE(ac.achievement_count, 0) as achievements_count,
      ROW_NUMBER() OVER (ORDER BY COALESCE(xp.xp_ganho, 0) DESC) as rank
    FROM user_levels ul
    LEFT JOIN profiles p ON p.id = ul.user_id
    LEFT JOIN xp_no_periodo xp ON xp.uid = ul.user_id
    LEFT JOIN (
      SELECT ua.user_id, COUNT(*) as achievement_count
      FROM user_achievements ua
      GROUP BY ua.user_id
    ) ac ON ac.user_id = ul.user_id
    WHERE COALESCE(xp.xp_ganho, 0) > 0
    ORDER BY COALESCE(xp.xp_ganho, 0) DESC
    LIMIT limit_count;
  END IF;
END;
$function$;

COMMENT ON FUNCTION public.get_leaderboard(integer, text) IS
  'Ranking de XP. period_filter=all: total_xp vitalicio (comportamento original). weekly/monthly: XP ganho na janela, somado do delta de audit_logs em user_levels (ficha 02-08).';
