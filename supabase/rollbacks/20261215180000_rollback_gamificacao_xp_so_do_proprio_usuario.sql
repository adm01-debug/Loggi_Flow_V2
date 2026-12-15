-- Rollback de 20261215180000_gamificacao_xp_so_do_proprio_usuario.
--
-- Devolve add_user_xp ao corpo original (sem a trava de p_user_id = auth.uid())
-- e restaura o grant que existia antes. ATENCAO: reaplicar o corpo original
-- reabre a falha (qualquer autenticado credita XP em qualquer conta).
-- =============================================================================

BEGIN;

create or replace function public.add_user_xp(p_user_id uuid, p_xp_amount integer, p_coins_amount integer default 0)
returns void
language plpgsql
security definer
as $$
declare
  v_current_xp integer;
  v_total_xp integer;
  v_new_level integer;
  v_current_level integer;
begin
  select current_xp, total_xp, level into v_current_xp, v_total_xp, v_current_level
    from user_levels where user_id = p_user_id;

  if not found then
    insert into user_levels (user_id, current_xp, total_xp, level, coins, streak_days)
    values (p_user_id, p_xp_amount, p_xp_amount, 1, p_coins_amount, 1);
    return;
  end if;

  v_total_xp := v_total_xp + p_xp_amount;
  v_new_level := greatest(1, floor(sqrt(v_total_xp / 100.0)) + 1);

  update user_levels
     set current_xp = current_xp + p_xp_amount,
         total_xp = v_total_xp,
         level = v_new_level,
         coins = coins + p_coins_amount,
         last_activity_date = current_date,
         updated_at = now()
   where user_id = p_user_id;

  if v_new_level > v_current_level then
    update user_levels
       set coins = coins + (50 * (v_new_level - v_current_level))
     where user_id = p_user_id;
  end if;
end;
$$ language plpgsql security definer;

grant execute on function public.add_user_xp(uuid, integer, integer) to authenticated;

COMMIT;