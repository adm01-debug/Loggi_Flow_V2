CREATE OR REPLACE FUNCTION public.add_user_xp(p_user_id uuid, p_xp_amount integer, p_coins_amount integer DEFAULT 0)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_current_xp integer;
  v_total_xp integer;
  v_new_level integer;
  v_current_level integer;
begin
  -- Quem nao e service_role so credita a si mesmo: p_user_id tem que ser o
  -- usuario do token. Chamada de gatilho (sem JWT) tambem cai no erro, e e o
  -- que queremos: gatilho credita pelo dono da tabela, nao por RPC.
  if coalesce(auth.role(), '') <> 'service_role'
     and coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid) <> p_user_id then
    raise exception 'add_user_xp: so o proprio usuario pode receber XP (chamada para outro user_id)'
      using errcode = '42501';
  end if;

  -- Credito negativo nao existe: XP se ganha, nao se tira por RPC.
  if p_xp_amount is null or p_xp_amount < 0 or p_coins_amount is null or p_coins_amount < 0 then
    raise exception 'add_user_xp: p_xp_amount e p_coins_amount precisam ser >= 0'
      using errcode = '22023';
  end if;

  select current_xp, total_xp, level
    into v_current_xp, v_total_xp, v_current_level
    from public.user_levels
   where user_id = p_user_id;

  if not found then
    insert into public.user_levels (user_id, current_xp, total_xp, level, coins, streak_days)
    values (p_user_id, p_xp_amount, p_xp_amount, 1, p_coins_amount, 1);
    return;
  end if;

  v_total_xp := v_total_xp + p_xp_amount;
  v_new_level := greatest(1, floor(sqrt(v_total_xp / 100.0)) + 1);

  update public.user_levels
     set current_xp = current_xp + p_xp_amount,
         total_xp = v_total_xp,
         level = v_new_level,
         coins = coins + p_coins_amount,
         last_activity_date = current_date,
         updated_at = now()
   where user_id = p_user_id;

  if v_new_level > v_current_level then
    update public.user_levels
       set coins = coins + (50 * (v_new_level - v_current_level))
     where user_id = p_user_id;
  end if;
end;
$function$
