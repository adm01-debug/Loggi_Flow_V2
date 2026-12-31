-- Reverte 20261209233000: restaura add_user_xp sem a checagem de dono.
-- Volta a aceitar qualquer p_user_id de um usuario autenticado (comportamento
-- de antes da ficha 02-13) -- so usar se a checagem nova quebrar algum caller
-- legitimo ainda nao migrado.
-- GUARDA: este arquivo abre transacao propria. O `raise` de recusa so desfaz
-- tudo se houver transacao -- sem ela o psql segue e executa os `drop`
-- abaixo da recusa. Rode com: psql -v ON_ERROR_STOP=1 --single-transaction


BEGIN;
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
BEGIN
  IF p_xp_amount < 0 OR p_coins_amount < 0 THEN
    RAISE EXCEPTION 'XP and coins amounts must be non-negative';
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

COMMIT;
