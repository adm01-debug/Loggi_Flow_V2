-- E382: a Logistica so despacha parte de um pedido quando o Coordenador Comercial
-- autorizou, e so o que ele autorizou.
--
-- Contrato: ECOSSISTEMA-COORDENACAO/CONTRATO-E382-ENVIO-PARCIAL-LOGGI.md.
-- O aviso `pedido.decisao_tomada` v1 (assunto `envio_parcial`, decisao `aprovada`)
-- chega pela `eventos-inbox` que ja existe. O Loggi guarda a autorizacao por
-- decisao e item e confere na hora de despachar, no banco — nao so na tela.
--
-- Nada muda para quem nao manda parcial: sem autorizacao de parcial, a conferencia
-- so recusa quando o pedido ficaria incompleto. Pedido que nao se conhece (sem
-- total) e tratado como parcial, conforme o item 4 do contrato.
begin;

-- -----------------------------------------------------------------------------
-- 1. Onde a autorizacao fica guardada.
-- -----------------------------------------------------------------------------
create table if not exists public.envio_parcial_autorizacoes (
  id                    uuid primary key default gen_random_uuid(),
  champions_pedido_id   text not null check (length(btrim(champions_pedido_id)) > 0),
  champions_decisao_id  text not null check (length(btrim(champions_decisao_id)) > 0),
  champions_item_id     text not null check (length(btrim(champions_item_id)) > 0),
  quantidade            numeric not null check (quantidade > 0),
  pedido_numero         text,
  evento_id             uuid not null references public.evento_inbox(evento_id) on delete restrict,
  tomada_em             timestamptz,
  cancelada_em          timestamptz,
  criado_em             timestamptz not null default now(),
  -- mesmo aviso reenviado e a mesma decisao republicada nao somam duas vezes
  unique (champions_decisao_id, champions_item_id)
);

comment on table public.envio_parcial_autorizacoes is
  'Quanto o Coordenador Comercial (Champions) autorizou despachar por item de pedido. Fonte: pedido.decisao_tomada@1 assunto=envio_parcial decisao=aprovada. A chave unica (champions_decisao_id, champions_item_id) impede somar o mesmo aviso duas vezes. pedido.cancelado marca cancelada_em.';
comment on column public.envio_parcial_autorizacoes.quantidade is
  'O que ESTA autorizacao libera, nao o acumulado. Duas autorizacoes do mesmo pedido sao dois avisos e somam.';

create index if not exists envio_parcial_por_pedido_idx
  on public.envio_parcial_autorizacoes (champions_pedido_id, champions_item_id);

alter table public.envio_parcial_autorizacoes enable row level security;

drop policy if exists "Leitura de autorizacoes de envio parcial" on public.envio_parcial_autorizacoes;
create policy "Leitura de autorizacoes de envio parcial"
  on public.envio_parcial_autorizacoes for select
  to authenticated
  using (public.pode_ler_dado_sensivel(auth.uid()));

-- Só o sistema (service_role) grava: o aviso chega pela inbox, nao pela tela.
revoke all on public.envio_parcial_autorizacoes from anon, authenticated;
grant select on public.envio_parcial_autorizacoes to authenticated;
grant all on public.envio_parcial_autorizacoes to service_role;

-- -----------------------------------------------------------------------------
-- 2. O tratador do aviso (chamado por loggi_processar_inbox).
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014): le e grava envio_parcial_autorizacoes (tabela fechada
-- para anon/authenticated) e only service_role chama; sem definer o tratador nao roda como dono.
create or replace function public.loggi_guardar_envio_parcial(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids        jsonb;
  v_dados      jsonb;
  v_pedido     text;
  v_decisao    text;
  v_item       jsonb;
  v_quantidade numeric;
begin
  select i.ids, i.dados into v_ids, v_dados
    from public.evento_inbox i where i.evento_id = p_evento_id;
  if v_ids is null then
    return false;
  end if;

  v_ids    := coalesce(v_ids, '{}'::jsonb);
  v_dados  := coalesce(v_dados, '{}'::jsonb);
  v_pedido := nullif(btrim(coalesce(v_ids->>'champions_pedido_id', '')), '');
  v_decisao := nullif(btrim(coalesce(v_ids->>'champions_decisao_id', '')), '');

  -- Outro assunto que nao o parcial: nao e com esta funcao.
  if coalesce(v_dados->>'assunto', '') <> 'envio_parcial' then
    return false;
  end if;

  if v_pedido is null or v_decisao is null then
    raise exception 'aviso sem champions_pedido_id ou champions_decisao_id' using errcode = '22023';
  end if;

  -- Recusa/desistencia nao autoriza nada e nao derruba o que ja foi autorizado.
  if coalesce(v_dados->>'decisao', '') <> 'aprovada' then
    return true;
  end if;

  if jsonb_typeof(v_dados->'itens') <> 'array' or jsonb_array_length(v_dados->'itens') = 0 then
    -- Sem a lista, nao despacha nada (o proprio contrato diz isso); guarda o aviso
    -- como processado e deixa o motivo para quem for olhar.
    raise exception 'envio_parcial aprovado sem itens' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(v_dados->'itens') loop
    v_quantidade := nullif(v_item->>'quantidade', '')::numeric;
    if nullif(btrim(coalesce(v_item->>'champions_item_id', '')), '') is null
       or v_quantidade is null or v_quantidade <= 0 then
      raise exception 'item de envio parcial invalido: %', v_item using errcode = '22023';
    end if;

    insert into public.envio_parcial_autorizacoes (
      champions_pedido_id, champions_decisao_id, champions_item_id,
      quantidade, pedido_numero, evento_id, tomada_em
    ) values (
      v_pedido, v_decisao, btrim(v_item->>'champions_item_id'),
      v_quantidade, nullif(v_dados->>'pedido_numero', ''),
      p_evento_id, nullif(v_dados->>'tomada_em', '')::timestamptz
    )
    on conflict (champions_decisao_id, champions_item_id) do nothing;
  end loop;

  return true;
end;
$$;
comment on function public.loggi_guardar_envio_parcial(uuid) is
  'Consome pedido.decisao_tomada@1 com assunto envio_parcial: guarda o que foi autorizado por item (sem somar o mesmo aviso duas vezes). Recusa/desistencia nao autoriza. Outro assunto responde false (sem tratador).';

revoke all on function public.loggi_guardar_envio_parcial(uuid) from public, anon, authenticated;
grant execute on function public.loggi_guardar_envio_parcial(uuid) to service_role;

-- Pedido cancelado derruba as autorizacoes daquele pedido.
-- SECURITY DEFINER justificado (ADR 0014): atualiza envio_parcial_autorizacoes, tabela sem grant de
-- escrita para anon/authenticated; so service_role chama.
create or replace function public.loggi_cancelar_envio_parcial(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido text;
begin
  select i.ids->>'champions_pedido_id' into v_pedido
    from public.evento_inbox i where i.evento_id = p_evento_id;
  if v_pedido is null then
    return false;
  end if;
  v_pedido := nullif(btrim(v_pedido), '');
  if v_pedido is null then
    return false;
  end if;

  update public.envio_parcial_autorizacoes
     set cancelada_em = coalesce(cancelada_em, now())
   where champions_pedido_id = v_pedido
     and cancelada_em is null;
  return true;
end;
$$;
comment on function public.loggi_cancelar_envio_parcial(uuid) is
  'pedido.cancelado: marca cancelada_em nas autorizacoes daquele pedido, para que nenhuma remessa parcial nova seja aceita depois do cancelamento.';

revoke all on function public.loggi_cancelar_envio_parcial(uuid) from public, anon, authenticated;
grant execute on function public.loggi_cancelar_envio_parcial(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 3. A regra: quanto ainda pode sair daquele item.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014): soma envio_parcial_autorizacoes para authenticated sem dar
-- leitura direta da tabela; e a regra unica de quanto ja foi autorizado.
create or replace function public.loggi_autorizado_envio_parcial(
  p_pedido text,
  p_item text
)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(a.quantidade), 0)
    from public.envio_parcial_autorizacoes a
   where a.champions_pedido_id = p_pedido
     and a.champions_item_id = p_item
     and a.cancelada_em is null;
$$;
comment on function public.loggi_autorizado_envio_parcial(text, text) is
  'Soma o que foi autorizado despachar deste item deste pedido (autorizacoes nao canceladas).';

revoke all on function public.loggi_autorizado_envio_parcial(text, text) from public, anon;
grant execute on function public.loggi_autorizado_envio_parcial(text, text) to authenticated, service_role;

-- SECURITY DEFINER justificado (ADR 0014): le entregas/pedido_itens/envio_parcial_autorizacoes por
-- tras da RLS para qualquer usuario autenticado saber se pode despachar; so le, nao altera dado.
create or replace function public.loggi_conferir_envio_parcial(p_entrega_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_pedido     text;
  v_autorizado numeric := 0;
  v_ja_saiu     numeric;
  v_esta        numeric;
  v_falta       numeric;
  v_item        text;
  v_recusas     text[] := '{}';
begin
  select e.champions_pedido_id into v_pedido
    from public.entregas e
   where e.id = p_entrega_id and e.deleted_at is null;

  -- Sem elo com o pedido do Champions nao ha como falar de parcial.
  if v_pedido is null then
    return true;
  end if;

  for v_item, v_esta in
    select coalesce(i.champions_item_id, '') as champions_item_id, i.quantidade
      from public.entrega_itens i
     where i.entrega_id = p_entrega_id
  loop
    v_autorizado := public.loggi_autorizado_envio_parcial(v_pedido, v_item);

    select coalesce(sum(it.quantidade), 0) into v_ja_saiu
      from public.entrega_itens it
      join public.entregas e on e.id = it.entrega_id
     where e.champions_pedido_id = v_pedido
       and e.id <> p_entrega_id
       and e.deleted_at is null
       and it.champions_item_id = v_item;

    -- Item sem nenhuma autorizacao neste pedido nao e assunto desta tabela.
    if v_autorizado = 0 then
      continue;
    end if;

    if v_ja_saiu + v_esta > v_autorizado then
      v_falta := v_ja_saiu + v_esta - v_autorizado;
      v_recusas := array_append(v_recusas,
        format('%s: faltam %s autorizados', v_item, trim(to_char(v_falta, 'FM999999990.999'))));
    end if;
  end loop;

  if array_length(v_recusas, 1) > 0 then
    raise exception 'envio_parcial_nao_autorizado: %', array_to_string(v_recusas, '; ')
      using errcode = '42501';
  end if;

  -- Parcial (ou pedido de total desconhecido) e sem uma unica autorizacao: recusa.
  select coalesce(sum(a.quantidade), 0) into v_autorizado
    from public.envio_parcial_autorizacoes a
   where a.champions_pedido_id = v_pedido
     and a.cancelada_em is null;

  -- Total do pedido: hoje so o romaneio traz os itens de cada remessa, entao o
  -- total e desconhecido em todo pedido. Contrato, item 4: pedido de total
  -- desconhecido e tratado como parcial. Quando o total passar a existir, este e
  -- o unico ponto a mudar (somar o que ja saiu e comparar com o total).
  if v_autorizado = 0 then
    raise exception 'envio_parcial_nao_autorizado: o pedido % ainda nao tem envio parcial autorizado pelo Coordenador Comercial; despache o pedido completo ou peca a autorizacao', v_pedido
      using errcode = '42501';
  end if;

  return true;
end;
$$;
comment on function public.loggi_conferir_envio_parcial(uuid) is
  'Confere na hora de despachar se a remessa cabe no que o Coordenador Comercial autorizou (contrato E382, item 4). Recusa com 42501 e diz item e quanto falta autorizar.';

revoke all on function public.loggi_conferir_envio_parcial(uuid) from public, anon;
grant execute on function public.loggi_conferir_envio_parcial(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 4. A trava: vale para qualquer caminho de escrita nos itens da remessa.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014): gatilho em entrega_itens precisa conferir a remessa mesmo
-- quando quem escreve e um usuario sem leitura das tabelas do pedido; so chama a conferencia.
create or replace function public.trg_entrega_itens_conferir_parcial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.loggi_conferir_envio_parcial(coalesce(new.entrega_id, old.entrega_id));
  return new;
end;
$$;

drop trigger if exists tr_entrega_itens_conferir_parcial on public.entrega_itens;
create trigger tr_entrega_itens_conferir_parcial
  after insert or update on public.entrega_itens
  for each row execute function public.trg_entrega_itens_conferir_parcial();

-- -----------------------------------------------------------------------------
-- 5. O tratador passa a conhecer o aviso e o cancelamento.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014): despacha evento_inbox para os tratadores do pedido,
-- tabelas fechadas para anon/authenticated; so service_role chama.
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
    elsif v_tipo like 'compra.emitida%' then
      v_ok := public.loggi_criar_coleta_da_compra(p_evento_id);
    elsif v_tipo like 'compra.coleta_autorizada%' then
      v_ok := public.loggi_planejar_coleta_autorizada(p_evento_id);
    elsif v_tipo like 'pedido.decisao_tomada%' then
      v_ok := public.loggi_guardar_envio_parcial(p_evento_id);
    elsif v_tipo like 'pedido.cancelado%' then
      v_ok := public.loggi_cancelar_envio_parcial(p_evento_id);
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