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
-- Regra (contrato E382, secao 4), por item do pedido:
--   1. se, com esta remessa, todos os itens do pedido chegam ao total: e o
--      pedido completo, ou o resto dele: despacha sem autorizacao;
--   2. senao e parcial: cada item da remessa tem de caber no autorizado
--      (ja saiu + esta remessa <= autorizado); nao coube, recusa e diz qual
--      item e quanto falta autorizar;
--   3. sem autorizacao, parcial e sempre recusado;
--   4. sem o total do pedido no banco, nao da para dizer que e completo:
--      trata como parcial (mensagem propria). O total vem em
--      pedido.formalizado, que o Loggi passa a tratar aqui.
--
-- Depende de 20270101060000 (autorizacoes e o tratador de pedido.decisao_tomada).
begin;

-- 1. O gatilho que conferia ao gravar item sai: ele recusava tambem o pedido
-- completo, porque ainda nao compara com o total. O cascade leva o gatilho
-- de 20270101060000 junto.
drop trigger if exists tr_entrega_itens_conferir_parcial on public.entrega_itens;
drop function if exists public.trg_entrega_itens_conferir_parcial();
drop function if exists public.loggi_conferir_envio_parcial(uuid) cascade;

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

CREATE OR REPLACE FUNCTION public.eventos_loggi_entrega()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_itens jsonb;
begin
  if new.status = 'despachado' then
    select jsonb_agg(jsonb_build_object('champions_item_id', i.champions_item_id, 'quantidade', i.quantidade))
      into v_itens from public.entrega_itens i where i.entrega_id = new.id;
    if new.champions_pedido_id is null or v_itens is null then
      return new;
    end if;
    begin
      perform public.loggi_travar_parcial_sem_autorizacao(new.id);
    exception when others then
      perform public.loggi_registrar_falha('pedido.despachado', new.id::text, sqlerrm);
      raise;
    end;
  end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loggi_conferir_envio_parcial(_entrega_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_pedido text;
  v_item record;
  v_total integer;
  v_ja_saiu integer;
  v_autorizado integer;
  v_falta integer;
  v_remessa jsonb := '{}'::jsonb;
  v_parcial boolean := false;
  v_tem_item boolean := false;
  v_itens_incompletos jsonb := '[]'::jsonb;
  v_falta_autorizacao jsonb := '[]'::jsonb;
  v_sem_total jsonb := '[]'::jsonb;
  v_pend record;
  v_totais_depois jsonb := '[]'::jsonb;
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

    v_tem_item := true;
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

    -- Ja saiu + esta remessa podem passar do total? So o excedente pede
    -- autorizacao. (Item que so repete o total nao e excedente.)
    v_falta := greatest(v_ja_saiu + v_item.quantidade - v_total - v_autorizado, 0);

    if v_falta > 0 then
      v_falta_autorizacao := v_falta_autorizacao || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'falta_autorizar', v_falta::text);
    end if;

    -- Parte 2 da regra: se esta remessa nao fecha o item, ele tem de caber no
    -- autorizado (ja saiu + esta remessa <= autorizado). Anota para decidir
    -- depois do laco: so e parcial se, no fim, algum item do pedido ficar
    -- incompleto (o resto que fecha o pedido nunca e parcial).
    if v_ja_saiu + v_item.quantidade < v_total
       and v_ja_saiu + v_item.quantidade > v_autorizado then
      v_itens_incompletos := v_itens_incompletos || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'excede', (v_ja_saiu + v_item.quantidade - v_autorizado)::text);
    end if;
  end loop;

  if not v_tem_item then
    -- Remessa sem item: nao da para dizer que e completa nem que e parcial.
    return jsonb_build_object(
      'completo', false,
      'motivo', 'remessa sem itens',
      'sem_total', '[]'::jsonb,
      'itens', '[]'::jsonb);
  end if;

  -- Soma das quantidades desta remessa, por item do pedido (nunca soma no
  -- laco item a item: no laco de registro de plpgsql isso da erro).
  select coalesce(jsonb_object_agg(s.item_id, s.soma), '{}'::jsonb)
    into v_remessa
    from (select i.champions_item_id as item_id, sum(i.quantidade)::integer as soma
            from public.entrega_itens i
           where i.entrega_id = _entrega_id
           group by i.champions_item_id) s;

  -- Regra 1: se, com esta remessa, todos os itens do pedido chegam ao total,
  -- e o pedido completo, ou o resto dele: despacha sem autorizacao.
  -- Regra 2: senao e parcial: cada item da remessa tem de caber no
  -- autorizado; nao coube, e o item entra em 'itens' (falta autorizar).
  v_parcial := false;
  if jsonb_array_length(v_sem_total) = 0 then
    for v_pend in
      select t.champions_item_id,
             t.quantidade::integer as total,
             coalesce((select sum(x.quantidade)::integer
                         from public.entrega_itens x
                         join public.entregas e on e.id = x.entrega_id
                        where e.champions_pedido_id = v_pedido
                          and x.champions_item_id = t.champions_item_id
                          and e.deleted_at is null
                          and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue')
                          and e.id <> _entrega_id), 0) as ja_saiu
        from public.pedido_itens t
       where t.pedido_id = v_pedido
         and t.cancelado_em is null
    loop
      v_parcial := (v_pend.ja_saiu + coalesce((v_remessa->>v_pend.champions_item_id)::integer, 0)) < v_pend.total;
      if v_parcial then
        exit;
      end if;
          v_parcial := (v_pend.ja_saiu + coalesce((v_remessa->>v_pend.champions_item_id)::integer, 0)) < v_pend.total;
      if v_parcial then
        exit;
      end if;
    end loop;
  else
    v_parcial := true;
  end if;

  if v_parcial then
    for v_pend in
      select value as x from jsonb_array_elements(v_itens_incompletos)
    loop
      v_falta_autorizacao := v_falta_autorizacao || jsonb_build_object(
        'champions_item_id', v_pend.x->>'champions_item_id',
        'falta_autorizar', v_pend.x->>'excede');
    end loop;
    -- Parcial sem nenhum item marcado (os que ja sairam sobraram ou o total
    -- mudou depois): o pedido nao fecha com esta remessa, entao nao e completo
    -- e nao ha como dizer qual item faltou autorizar.
    if jsonb_array_length(v_falta_autorizacao) = 0 then
      v_falta_autorizacao := jsonb_build_array(jsonb_build_object(
        'champions_item_id', coalesce(v_pend.champions_item_id, ''),
        'falta_autorizar', 'autorizacao de envio parcial'));
    end if;
  else
    -- Completo (ou resto): nunca exige autorizacao. O excedente sobre o total
    -- continua recusado a parte (loggi_travar_parcial_sem_autorizacao).
    if jsonb_array_length(v_itens_incompletos) = 0 then
      v_falta_autorizacao := '[]'::jsonb;
    end if;
  end if;

  return jsonb_build_object(
    'completo', jsonb_array_length(v_falta_autorizacao) = 0
                and jsonb_array_length(v_sem_total) = 0
                and not v_parcial,
    'sem_total', v_sem_total,
    'itens', v_falta_autorizacao);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loggi_confirmar_despacho(p_entrega_id uuid, p_despacho_limite date, p_motivo_codigo text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.loggi_guardar_pedido_formalizado(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.loggi_processar_inbox(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.loggi_travar_parcial_sem_autorizacao(_entrega_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if jsonb_array_length(coalesce(v_conferencia->'itens', '[]'::jsonb)) > 0 then
    raise exception 'envio_parcial_acima_do_autorizado: falta autorizacao de envio parcial para %',
      (select string_agg(x->>'champions_item_id' || ' (faltam ' || (x->>'falta_autorizar') || ')', ', ')
         from jsonb_array_elements(v_conferencia->'itens') x)
      using errcode = '42501';
  end if;
  raise exception 'envio_parcial_nao_autorizado: esta remessa deixa o pedido incompleto e o pedido nao tem envio parcial autorizado'
    using errcode = '42501';
end;
$function$
;

comment on function public.loggi_conferir_envio_parcial(uuid) is
  'E382 (contrato secao 4): le a remessa e diz completo/parcial e, se parcial, quais itens nao cabem no autorizado. So le.';
revoke all on function public.loggi_conferir_envio_parcial(uuid) from public, anon;
grant execute on function public.loggi_conferir_envio_parcial(uuid) to authenticated, service_role;

comment on function public.loggi_travar_parcial_sem_autorizacao(uuid) is
  'E382: recusa (42501) a remessa parcial sem autorizacao, item a item, ou sem o total do pedido. Remessa que fecha o pedido (completa ou o resto) passa.';
revoke all on function public.loggi_travar_parcial_sem_autorizacao(uuid) from public, anon;
grant execute on function public.loggi_travar_parcial_sem_autorizacao(uuid) to authenticated, service_role;

comment on function public.loggi_confirmar_despacho(uuid, date, text) is
  'Confirma ou ajusta o despacho-limite da entrega (operador). Grava o motivo-codigo quando o ajuste difere do sugerido; o gatilho publica despacho.data_confirmada. Desde a E382 recusa (42501) remessa parcial sem autorizacao.';
revoke all on function public.loggi_confirmar_despacho(uuid, date, text) from public, anon;
grant execute on function public.loggi_confirmar_despacho(uuid, date, text) to authenticated, service_role;

comment on function public.loggi_guardar_pedido_formalizado(uuid) is
  'E382: grava o total de cada item do pedido (pedido.formalizado v2). Roda dentro de loggi_processar_inbox.';
revoke all on function public.loggi_guardar_pedido_formalizado(uuid) from public, anon;
grant execute on function public.loggi_guardar_pedido_formalizado(uuid) to service_role;

revoke all on function public.loggi_processar_inbox(uuid) from public, anon, authenticated;
grant execute on function public.loggi_processar_inbox(uuid) to service_role;

commit;
