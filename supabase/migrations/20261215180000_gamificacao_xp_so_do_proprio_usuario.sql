-- =============================================================================
-- Gamificacao: cada usuario so credita XP e moeda em si mesmo (item #1 da
-- auditoria de 2026-12-05, "So o proprio usuario ganha XP/moedas").
--
-- Causa: add_user_xp(p_user_id, ...) e SECURITY DEFINER, escreve em user_levels
-- sem passar por RLS, e estava com EXECUTE para authenticated. Qualquer usuario
-- logado podia chamar a RPC com o id de OUTRA conta (ou chamar em loop na
-- propria) e inflar XP, nivel e moedas de quem quisesse - inclusive de um
-- administrador. O front so chama com o proprio userId, mas a RPC e publica.
--
-- Correcao: a funcao passa a exigir que p_user_id seja o usuario da sessao
-- quando quem chama e um usuario final (authenticated). service_role continua
-- podendo creditar em nome de qualquer um, que e o caso dos gatilhos de coleta e
-- entrega (trigger_coleta_xp/trigger_entrega_xp rodam como dono da tabela).
-- search_path vazio e a regra de calculo mantida identica.
-- =============================================================================

BEGIN;

-- SECURITY DEFINER justificado: a funcao escreve XP em user_levels, que o usuario
-- comum nao edita por RLS, e e chamada pelos gatilhos de coleta/entrega alem do
-- front. A autorizacao fica explicita no corpo (so o proprio usuario ou
-- service_role). search_path vazio.
create or replace function public.add_user_xp(
  p_user_id uuid,
  p_xp_amount integer,
  p_coins_amount integer default 0
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

comment on function public.add_user_xp(uuid, integer, integer) is
  'Credita XP/moeda. Usuario final so em si mesmo (p_user_id = auth.uid()); service_role credita em nome de qualquer um (gatilhos).';

revoke all on function public.add_user_xp(uuid, integer, integer) from public, anon;
grant execute on function public.add_user_xp(uuid, integer, integer) to authenticated, service_role;

COMMIT;