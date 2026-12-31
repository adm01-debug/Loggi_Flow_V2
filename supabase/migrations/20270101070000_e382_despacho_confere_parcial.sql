-- E382 (correcao): a conferencia do envio parcial muda de lugar.
--
-- O ensaio em banco descartavel reprovou a versao primeira
-- (20270101060000): ela conferia ao gravar o item, disparava em todo item e
-- recusava ate o pedido completo ("ainda nao tem envio parcial autorizado"),
-- e deixava passar item sem autorizacao quando outro item do mesmo pedido
-- estava autorizado. Aqui a regra passa para os dois momentos de despacho:
-- loggi_confirmar_despacho (operador) e a mudanca para 'despachado' em
-- entregas (gatilho, qualquer caminho de escrita).
--
--   1. pedido completo (ou o resto dele) despacha sem autorizacao;
--   2. parcial: por item, ja saiu + esta remessa tem de caber no autorizado;
--   3. item sem autorizacao e recusado, mesmo com outro item autorizado;
--   4. sem o total do pedido no banco, nao da para dizer que e completo:
--      recusa com mensagem propria (o total vem em pedido.formalizado, que o
--      Loggi passa a tratar aqui).
--
-- Depende de 20270101060000 (autorizacoes e o tratador de pedido.decisao_tomada).
begin;

-- 1. O gatilho que conferia ao gravar item sai: ele recusava tambem o pedido
-- completo, porque ainda nao compara com o total.
drop trigger if exists trg_entrega_itens_conferir_parcial on public.entrega_itens;
drop function if exists public.loggi_conferir_envio_parcial(uuid);

-- 2. Autorizacao que veio depois de pedido.alterado: pode ser maior que o
-- total atual.
alter table public.envio_parcial_autorizacoes
  add column if not exists pedido_alterado_em timestamptz;
comment on column public.envio_parcial_autorizacoes.pedido_alterado_em is
  'Momento em que veio pedido.alterado com este item: a autorizacao vale o menor entre o autorizado e o total atual.';

-- 3. O pedido passa a tratar pedido.formalizado: e de onde vem o total por item.
create table if not exists public.pedido_itens (
  pedido_id text not null check (length(btrim(pedido_id)) > 0),
  champions_item_id text not null check (length(btrim(champions_item_id)) > 0),
  quantidade integer not null check (quantidade > 0),
  formalizado_em timestamptz not null default now(),
  alterado_em timestamptz,
  cancelado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (pedido_id, champions_item_id)
);
comment on table public.pedido_itens is
  'Total de itens do pedido do Champions (pedido.formalizado v2). Fonte de "total" em loggi_conferir_envio_parcial: completo ou resto nao exige autorizacao; parcial exige.';
comment on column public.pedido_itens.alterado_em is
  'Ultimo pedido.alterado deste item: vale o menor entre o autorizado e o total atual.';
comment on column public.pedido_itens.cancelado_em is
  'pedido.cancelado: item nao conta mais no total nem no despacho.';

alter table public.pedido_itens enable row level security;

drop policy if exists "E382 pedido_itens leitura com papel" on public.pedido_itens;
create policy "E382 pedido_itens leitura com papel" on public.pedido_itens
  for select to authenticated
  using (public.pode_ler_dado_sensivel(auth.uid()));

revoke all on table public.pedido_itens from public, anon;
grant select on table public.pedido_itens to authenticated;
grant all on table public.pedido_itens to service_role;

-- 4. A regra. SECURITY DEFINER justificado: a conferencia roda dentro do
-- gatilho de publicacao, que o operador nao controla; a funcao so le.
-- Só o excedente sobre o total do pedido exige autorização, item a item:
-- remessa que fecha o pedido não olha autorização; parcial sem autorização
-- recusa; item sem autorização recusa mesmo com outro item autorizado; duas
-- remessas que somam o total aceitam.
create or replace function public.loggi_conferir_envio_parcial(_entrega_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_pedido text;
  v_item record;
  v_total integer;
  v_ja_saiu integer;
  v_autorizado integer;
  v_falta integer;
  v_parcial boolean := false;
  v_falta_autorizacao jsonb := '[]'::jsonb;
  v_sem_total jsonb := '[]'::jsonb;
begin
  select e.champions_pedido_id into v_pedido
    from public.entregas e
   where e.id = _entrega_id;

  if v_pedido is null then
    return jsonb_build_object('completo', true, 'motivo', 'remessa sem pedido do Champions', 'itens', '[]'::jsonb);
  end if;

  -- Remessa sem elo ao Champions, ou pedido cujo total ainda nao chegou
  -- (pedido.formalizado): nao da para dizer que e completo nem que e parcial.
  if v_pedido is null then
    return jsonb_build_object('completo', true, 'motivo', 'remessa sem pedido do Champions', 'itens', '[]'::jsonb);
  end if;

  if not exists (select 1 from public.pedido_itens t where t.pedido_id = v_pedido) then
    return jsonb_build_object(
      'completo', false,
      'motivo', 'total do pedido nao recebido (pedido.formalizado)',
      'itens', '[]'::jsonb);
  end if;

  for v_item in
    select i.champions_item_id, sum(i.quantidade)::integer as quantidade
      from public.entrega_itens i
     where i.entrega_id = _entrega_id
     group by i.champions_item_id
  loop
    select coalesce(sum(t.quantidade), 0)::integer into v_total
      from public.pedido_itens t
     where t.pedido_id = v_pedido
       and t.champions_item_id = v_item.champions_item_id
       and t.cancelado_em is null;

    if v_total = 0 then
      v_sem_total := v_sem_total || to_jsonb(v_item.champions_item_id);
      continue;
    end if;

    select coalesce(sum(t.quantidade), 0)::integer into v_ja_saiu
      from public.entrega_itens t
      join public.entregas e on e.id = t.entrega_id
     where e.champions_pedido_id = v_pedido
       and t.champions_item_id = v_item.champions_item_id
       and e.id <> _entrega_id
       and e.deleted_at is null
       and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue');

    select coalesce(sum(least(
             a.quantidade,
             case when a.pedido_alterado_em is null then a.quantidade
                  else v_total end
           )), 0)::integer
      into v_autorizado
      from public.envio_parcial_autorizacoes a
     where a.champions_pedido_id = v_pedido
       and a.champions_item_id = v_item.champions_item_id
       and a.cancelada_em is null;

    if v_ja_saiu + v_item.quantidade > v_total then
      v_parcial := true;
    end if;

    -- Ja saiu + esta remessa podem passar do total? So o excedente pede
    -- autorizacao. (Item que so repete o total nao e excedente.)
    v_falta := greatest(v_ja_saiu + v_item.quantidade - v_total - v_autorizado, 0);

    if v_falta > 0 then
      v_falta_autorizacao := v_falta_autorizacao || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'falta_autorizar', v_falta);
    end if;
  end loop;

  return jsonb_build_object(
    'completo', jsonb_array_length(v_falta_autorizacao) = 0 and not v_parcial,
    'sem_total', v_sem_total,
    'itens', v_falta_autorizacao);
end;
$function$;
comment on function public.loggi_conferir_envio_parcial(uuid) is
  'E382: confere a remessa contra o total do pedido, item a item. Devolve {completo, sem_total:[item], itens:[{champions_item_id, falta_autorizar}]}. So o excedente sobre o total pede autorizacao, por item.';
revoke all on function public.loggi_conferir_envio_parcial(uuid) from public, anon;
grant execute on function public.loggi_conferir_envio_parcial(uuid) to authenticated, service_role;

-- 5. Recusa no despacho, com a mensagem que o operador le na tela.
create or replace function public.loggi_travar_parcial_sem_autorizacao(_entrega_id uuid)
returns void
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_conferencia jsonb;
begin
  v_conferencia := public.loggi_conferir_envio_parcial(_entrega_id);
  if coalesce((v_conferencia->>'completo')::boolean, true) then
    return;
  end if;

  if v_conferencia ? 'motivo' then
    if v_conferencia->>'motivo' like 'total do pedido%' then
      raise exception 'envio_parcial_sem_total_do_pedido: o sistema ainda nao recebeu o total deste pedido (pedido.formalizado); nao da para dizer se a remessa fecha o pedido'
        using errcode = '42501';
    end if;
    raise exception 'envio_parcial_nao_autorizado: esta remessa nao fecha o pedido e o pedido nao tem envio parcial autorizado'
      using errcode = '42501';
  end if;
  if jsonb_array_length(coalesce(v_conferencia->'sem_total', '[]'::jsonb)) > 0 then
    raise exception 'envio_parcial_sem_total_do_pedido: o sistema ainda nao recebeu o total deste pedido (pedido.formalizado); nao da para dizer se a remessa fecha o pedido'
      using errcode = '42501';
  end if;
  raise exception 'envio_parcial_acima_do_autorizado: falta autorizacao de envio parcial para %',
    (select string_agg(x->>'champions_item_id' || ' (faltam ' || (x->>'falta_autorizar') || ')', ', ')
       from jsonb_array_elements(coalesce(v_conferencia->'itens', '[]'::jsonb)) x)
    using errcode = '42501';
end;
$function$;
comment on function public.loggi_travar_parcial_sem_autorizacao(uuid) is
  'E382: recusa (42501) quando a remessa passa do total do pedido item a item e falta autorizacao de envio parcial, ou quando o total do pedido ainda nao chegou. Remessa que fecha o pedido passa.';
revoke all on function public.loggi_travar_parcial_sem_autorizacao(uuid) from public, anon;
grant execute on function public.loggi_travar_parcial_sem_autorizacao(uuid) to authenticated, service_role;


-- 6. O despacho do operador confere antes de gravar.
create or replace function public.loggi_confirmar_despacho(
  p_entrega_id uuid,
  p_despacho_limite date,
  p_motivo_codigo text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entrega uuid;
begin
  if p_despacho_limite is null then
    raise exception 'despacho_limite_obrigatorio' using errcode = '22023';
  end if;

  select e.id into v_entrega
    from public.entregas e
   where e.id = p_entrega_id and e.deleted_at is null;
  if v_entrega is null then
    raise exception 'entrega_inexistente: %', p_entrega_id using errcode = '22023';
  end if;

  perform public.loggi_travar_parcial_sem_autorizacao(v_entrega);

  update public.entregas
     set despacho_limite              = p_despacho_limite,
         despacho_limite_motivo       = nullif(btrim(coalesce(p_motivo_codigo, '')), ''),
         despacho_limite_confirmado_em = now(),
         updated_at                   = now()
   where id = v_entrega;

  return true;
end;
$$;
comment on function public.loggi_confirmar_despacho(uuid, date, text) is
  'Confirma ou ajusta o despacho-limite da entrega (operador). Grava o motivo-codigo quando o ajuste difere do sugerido; o gatilho publica despacho.data_confirmada. Desde a E382 recusa (42501) remessa parcial sem autorizacao.';
revoke all on function public.loggi_confirmar_despacho(uuid, date, text) from public, anon;
grant execute on function public.loggi_confirmar_despacho(uuid, date, text) to authenticated, service_role;

-- 7. O total do pedido, como os outros tratadores de entrada.
create or replace function public.loggi_guardar_pedido_formalizado(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids   jsonb;
  v_dados jsonb;
  v_pedido text;
  v_item  jsonb;
begin
  select i.ids, i.dados into v_ids, v_dados
    from public.evento_inbox i
   where i.evento_id = p_evento_id;
  if v_dados is null then
    return false;
  end if;
  if coalesce(v_dados->>'assunto', '') not in ('', 'formalizado')
     and v_dados->>'assunto' is not null then
    return false;
  end if;

  v_pedido := nullif(btrim(coalesce(v_ids->>'champions_pedido_id', v_dados->>'pedido_id', '')), '');
  if v_pedido is null then
    return false;
  end if;
  if jsonb_typeof(v_dados->'itens') <> 'array' or jsonb_array_length(v_dados->'itens') = 0 then
    return false;
  end if;

  for v_item in select * from jsonb_array_elements(v_dados->'itens') loop
    if nullif(btrim(coalesce(v_item->>'champions_item_id', '')), '') is null
       or coalesce((v_item->>'quantidade')::integer, 0) <= 0 then
      return false;
    end if;
    insert into public.pedido_itens (pedido_id, champions_item_id, quantidade, formalizado_em)
    values (
      v_pedido,
      v_item->>'champions_item_id',
      (v_item->>'quantidade')::integer,
      coalesce(nullif(v_dados->>'formalizado_em', '')::timestamptz, now())
    )
    on conflict (pedido_id, champions_item_id) do update
      set quantidade = excluded.quantidade,
          cancelado_em = null,
          updated_at = now();
  end loop;
  return true;
end;
$$;
comment on function public.loggi_guardar_pedido_formalizado(uuid) is
  'E382: grava o total por item do pedido (pedido.formalizado v2). Idempotente: a mesma formalizacao nao soma duas vezes.';
revoke all on function public.loggi_guardar_pedido_formalizado(uuid) from public, anon;
grant execute on function public.loggi_guardar_pedido_formalizado(uuid) to service_role;

-- 8. O processador de entrada conhece os tres avisos novos.
create or replace function public.loggi_processar_inbox(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo    text;
  v_ok      boolean := false;
begin
  select i.tipo into v_tipo from public.evento_inbox i where i.evento_id = p_evento_id;
  if v_tipo is null then
    return false;
  end if;

  begin
    if v_tipo like 'nf.autorizada%' then
      v_ok := public.loggi_vincular_nf_autorizada(p_evento_id);
    elsif v_tipo like 'romaneio.pronto%' then
      v_ok := public.loggi_vincular_romaneio(p_evento_id);
    elsif v_tipo like 'pedido.prazo_iniciado%' then
      v_ok := public.loggi_aplicar_prazo_iniciado(p_evento_id);
    elsif v_tipo like 'pedido.aprovado%' then
      v_ok := public.loggi_criar_entrega_do_pedido(p_evento_id);
    elsif v_tipo like 'pedido.formalizado%' then
      v_ok := public.loggi_guardar_pedido_formalizado(p_evento_id);
    elsif v_tipo like 'pedido.decisao_tomada%' then
      v_ok := public.loggi_guardar_envio_parcial(p_evento_id);
    elsif v_tipo like 'pedido.cancelado%' then
      v_ok := public.loggi_cancelar_envio_parcial(p_evento_id);
    elsif v_tipo like 'pedido.alterado%' then
      v_ok := public.loggi_aplicar_pedido_alterado(p_evento_id);
    elsif v_tipo like 'compra.emitida%' then
      v_ok := public.loggi_criar_coleta_da_compra(p_evento_id);
    elsif v_tipo like 'compra.coleta_autorizada%' then
      v_ok := public.loggi_planejar_coleta_autorizada(p_evento_id);
    else
      return false;
    end if;
  exception when others then
    perform public.loggi_registrar_falha(v_tipo, p_evento_id::text, 'vinculo_falhou: ' || sqlerrm);
    return false;
  end;

  if v_ok then
    update public.evento_inbox set processado_em = now(), motivo = null where evento_id = p_evento_id;
    update public.evento_inbox_erros set resolvido_em = now()
     where evento_id = p_evento_id and resolvido_em is null;
  end if;
  return v_ok;
end;
$$;
revoke all on function public.loggi_processar_inbox(uuid) from public, anon, authenticated;
grant execute on function public.loggi_processar_inbox(uuid) to service_role;

commit;