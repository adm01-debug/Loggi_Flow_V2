-- =============================================================================
-- Fato -> evento: o Loggi passa a publicar coleta.realizada, pedido.despachado e
-- pedido.entregue na malha do promo-tarefas (kit de eventos, migration
-- 20261213200000_promo_eventos.sql).
--
-- Por que existe: a adoÃƒÂ§ÃƒÂ£o do kit criou outbox/inbox/eventos_publicar, mas nenhum
-- ponto do Loggi publica nada Ã¢â‚¬â€ o coordenador mediu "hoje nÃƒÂ£o emite nem consome
-- nada". A entrega entregue ÃƒÂ© o que dispara pÃƒÂ³s-venda, faturamento e cliente ativo
-- do outro lado; hoje ninguÃƒÂ©m fica sabendo.
--
-- Publicar no GATILHO, e nÃƒÂ£o numa edge, ÃƒÂ© o que o modelo do kit manda: "o evento
-- nasce na MESMA transaÃƒÂ§ÃƒÂ£o do fato". Assim vale para qualquer caminho que mude o
-- status (tela, edge, sync do rastreio) e nÃƒÂ£o existe janela de fato sem evento.
--
-- Os contratos exigem ids universais que o Loggi nÃƒÂ£o tinha onde guardar
-- (champions_pedido_id, supply_pedido_compra_id) e itens por remessa
-- (champions_item_id/quantidade/peso_kg). Medido no banco em 15/12/2026: nenhuma
-- tabela ou coluna do publico tem 'pedido' no nome e nÃƒÂ£o existe tabela de itens de
-- entrega/coleta. Sem isso o evento nÃƒÂ£o passa no contrato do recebedor, entÃƒÂ£o este
-- migration tambÃƒÂ©m cria o lugar de guardar.
--
-- O QUE ESTE MIGRATION NÃƒÆ’O FAZ: preencher esses vÃƒÂ­nculos. `champions_pedido_id` e
-- `champions_item_id` vÃƒÂªm do Champions e o peso real do romaneio (evento 28,
-- `romaneio.pronto`); `supply_pedido_compra_id` vem do Supply. Quem escreve essas
-- colunas ÃƒÂ© o consumo desses eventos, que entra em PR seguinte. Enquanto elas
-- estiverem nulas, o gatilho NÃƒÆ’O publica e registra o motivo em
-- evento_publicacao_falha (visÃƒÂ­vel em evento_fila_saude) Ã¢â‚¬â€ silÃƒÂªncio ÃƒÂ© o que fazia
-- o dado se perder.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Onde guardar os ids universais (Parte 2.5 do kit).
-- -----------------------------------------------------------------------------
alter table public.entregas add column if not exists champions_pedido_id text;
alter table public.coletas  add column if not exists supply_pedido_compra_id text;

comment on column public.entregas.champions_pedido_id is
  'Pedido do Champions a que esta remessa pertence (id universal do kit de eventos). Nulo ate o consumo de romaneio.pronto preencher; sem ele pedido.despachado/pedido.entregue nao publicam.';
comment on column public.coletas.supply_pedido_compra_id is
  'Pedido de compra do Supply que autorizou esta coleta (id universal do kit de eventos). Nulo ate o consumo de compra.emitida preencher; sem ele coleta.realizada nao publica.';

create index if not exists entregas_champions_pedido_idx
  on public.entregas (champions_pedido_id) where champions_pedido_id is not null;
create index if not exists coletas_supply_pedido_idx
  on public.coletas (supply_pedido_compra_id) where supply_pedido_compra_id is not null;

-- -----------------------------------------------------------------------------
-- 2. Itens por remessa/coleta. Os contratos exigem `champions_item_id`,
--    `quantidade` e (coleta) `peso_kg` por item: e a base do rateio de frete por
--    peso e da conferencia no recebedor.
-- -----------------------------------------------------------------------------
create table if not exists public.entrega_itens (
  id                uuid primary key default gen_random_uuid(),
  entrega_id        uuid not null references public.entregas(id) on delete cascade,
  champions_item_id text not null check (length(btrim(champions_item_id)) > 0),
  quantidade        numeric not null check (quantidade > 0),
  peso_kg           numeric check (peso_kg is null or peso_kg >= 0),
  criado_em         timestamptz not null default now(),
  unique (entrega_id, champions_item_id)
);
comment on table public.entrega_itens is
  'Itens do pedido do Champions nesta remessa (uma entrega = uma remessa). Fonte de pedido.despachado/pedido.entregue (contratos exigem champions_item_id e quantidade).';

create table if not exists public.coleta_itens (
  id                uuid primary key default gen_random_uuid(),
  coleta_id         uuid not null references public.coletas(id) on delete cascade,
  champions_item_id text not null check (length(btrim(champions_item_id)) > 0),
  quantidade        numeric not null check (quantidade > 0),
  -- NOT NULL de proposito? Nao: a coleta pode ser registrada antes do romaneio dar
  -- o peso real. O gatilho cobra o peso no momento de publicar, nao no cadastro.
  peso_kg           numeric check (peso_kg is null or peso_kg >= 0),
  criado_em         timestamptz not null default now(),
  unique (coleta_id, champions_item_id)
);
comment on table public.coleta_itens is
  'Itens coletados por coleta (contrato coleta.realizada exige champions_item_id, quantidade e peso_kg por item).';

create index if not exists entrega_itens_entrega_idx on public.entrega_itens (entrega_id);
create index if not exists coleta_itens_coleta_idx   on public.coleta_itens (coleta_id);

alter table public.entrega_itens enable row level security;
alter table public.coleta_itens  enable row level security;

drop policy if exists "Authenticated can read entrega_itens" on public.entrega_itens;
create policy "Authenticated can read entrega_itens" on public.entrega_itens
  for select to authenticated using (true);
drop policy if exists "Authenticated can read coleta_itens" on public.coleta_itens;
create policy "Authenticated can read coleta_itens" on public.coleta_itens
  for select to authenticated using (true);

-- Escrita e do backend (edges usam service_role, que ignora RLS).
grant select on public.entrega_itens to authenticated;
grant select on public.coleta_itens  to authenticated;
grant all on public.entrega_itens to service_role;
grant all on public.coleta_itens  to service_role;
revoke all on public.entrega_itens from anon;
revoke all on public.coleta_itens  from anon;

-- -----------------------------------------------------------------------------
-- 3. Gatilhos: fato -> eventos_publicar.
--
-- Regra comum aos tres:
--   * so publica quando o vinculo e os itens existem (o contrato do recebedor
--     recusaria o resto) Ã¢â‚¬â€ sem isso, registra o motivo e SAI SEM ERRO, porque um
--     erro aqui derrubaria a atualizacao da entrega/coleta, que e o dado de valor;
--   * a chave de negocio vem do kit (chavePedidoRemessa = pedido:{id}:remessa:{id}),
--     entao o mesmo fato publicado de novo nao duplica evento.
-- -----------------------------------------------------------------------------

-- Uma entrega = uma remessa do Loggi. `entrega_total` (RN-10) = nao existe outra
-- remessa viva do mesmo pedido: com uma remessa so, a entrega completa o pedido.
-- Remessas parciais precisam ser cadastradas ANTES da ultima ser baixada.
create or replace function public.loggi_remessa_unica(p_entrega_id uuid, p_pedido_id text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select not exists (
    select 1 from public.entregas e
     where e.champions_pedido_id = p_pedido_id
       and e.id <> p_entrega_id
       and e.deleted_at is null
       and e.status not in ('ocorrencia')
  );
$$;

create or replace function public.eventos_loggi_entrega()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_itens     jsonb;
  v_motivo    text;
  v_tipo      text;
  v_dados     jsonb;
  v_chave     text;
  v_remessa   text := new.id::text;
begin
  if new.status = 'despachado' then
    v_tipo := 'pedido.despachado';
  elsif new.status = 'entregue' then
    v_tipo := 'pedido.entregue';
  else
    return new;                       -- status que nao e fato de malha
  end if;
  if new.champions_pedido_id is null then
    v_motivo := 'sem_pedido_do_champions';   -- sem o vinculo o contrato recusa
  end if;

  select jsonb_agg(jsonb_build_object(
           'champions_item_id', i.champions_item_id,
           'quantidade', i.quantidade))
    into v_itens
    from public.entrega_itens i
   where i.entrega_id = new.id;

  if v_motivo is null and v_itens is null then
    v_motivo := 'sem_itens_da_remessa';
  end if;

  v_chave := 'pedido:' || new.champions_pedido_id || ':remessa:' || v_remessa;

  -- Ja publicado? (o vinculo e os itens podem chegar depois do status: nesse
  -- caso o fato volta a ser tentado por tr_eventos_loggi_entrega_toque)
  if exists (select 1 from public.outbox o
              where o.tipo = v_tipo and o.chave_unica = v_chave) then
    return new;
  end if;

  if v_motivo is not null then
    insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    values (coalesce(v_tipo, 'pedido.' || new.status::text), v_chave, 'loggi_flow', v_motivo);
    return new;
  end if;

  v_dados := jsonb_build_object(
    'remessa_id', v_remessa,
    'entrega_total', public.loggi_remessa_unica(new.id, new.champions_pedido_id),
    'itens', v_itens,
    'transportadora', (select t.nome_fantasia from public.transportadoras t where t.id = new.transportadora_id)
  ) || case
      when v_tipo = 'pedido.despachado' then jsonb_build_object(
        'despachado_em', coalesce(to_jsonb(new.data_despacho), to_jsonb(now())))
      else jsonb_build_object(
        'entregue_em', coalesce(to_jsonb(new.data_entrega_efetiva), to_jsonb(now())))
    end;

  if new.codigo_rastreamento is not null then
    v_dados := v_dados || jsonb_build_object('rastreio', new.codigo_rastreamento);
  end if;
  if new.comprovante_entrega_url is not null then
    v_dados := v_dados || jsonb_build_object('comprovante_url', new.comprovante_entrega_url);
  end if;
  if new.recebedor is not null then
    v_dados := v_dados || jsonb_build_object('recebido_por', new.recebedor);
  end if;

  perform public.eventos_publicar(
    v_tipo,
    'loggi_flow',
    jsonb_strip_nulls(v_dados),
    jsonb_strip_nulls(jsonb_build_object(
      'champions_pedido_id', new.champions_pedido_id,
      'loggi_entrega_id', new.id,
      'finance_nf_id', new.nf_remessa
    )),
    v_chave,
    1
  );
  return new;
end;
$$;

comment on function public.eventos_loggi_entrega() is
  'Publica pedido.despachado/pedido.entregue quando a entrega muda para esse status. Nao publica sem champions_pedido_id ou itens: registra o motivo em evento_publicacao_falha e nao derruba a atualizacao.';

drop trigger if exists tr_eventos_loggi_entrega on public.entregas;
create trigger tr_eventos_loggi_entrega
  after insert or update of status, champions_pedido_id on public.entregas
  for each row execute function public.eventos_loggi_entrega();

-- Itens que chegam depois do status (romaneio consumido tarde) reabrem a
-- tentativa: o toque reescreve o vinculo e o gatilho acima volta a rodar.
create or replace function public.eventos_loggi_entrega_toque()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.entregas
     set champions_pedido_id = champions_pedido_id
   where id = new.entrega_id;
  return null;
end;
$$;

drop trigger if exists tr_eventos_loggi_entrega_toque on public.entrega_itens;
create trigger tr_eventos_loggi_entrega_toque
  after insert or update on public.entrega_itens
  for each row execute function public.eventos_loggi_entrega_toque();

create or replace function public.eventos_loggi_coleta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_itens   jsonb;
  v_motivo  text;
  v_chave   text;
  v_dados   jsonb;
begin
  -- O fato e a coleta EFETIVADA (data_efetiva_coleta preenchida), que hoje e
  -- gravada quando a pickup passa para em_transito. Status finalizada sozinho nao
  -- basta: coleta cancelada tambem finaliza.
  if new.data_efetiva_coleta is null then
    return new;
  end if;

  v_chave := 'coleta:' || new.id::text;

  -- Ja publicado? (vinculo e itens podem chegar depois da efetivacao: o fato
  -- volta a ser tentado por tr_eventos_loggi_coleta_toque)
  if exists (select 1 from public.outbox o
              where o.tipo = 'coleta.realizada' and o.chave_unica = v_chave) then
    return new;
  end if;

  if new.supply_pedido_compra_id is null then
    v_motivo := 'sem_pedido_de_compra_do_supply';
  end if;

  select jsonb_agg(jsonb_build_object(
           'champions_item_id', i.champions_item_id,
           'quantidade', i.quantidade,
           'peso_kg', i.peso_kg))
    into v_itens
    from public.coleta_itens i
   where i.coleta_id = new.id;

  if v_motivo is null and v_itens is null then
    v_motivo := 'sem_itens_da_coleta';
  elsif v_motivo is null and exists (select 1 from public.coleta_itens i
                                      where i.coleta_id = new.id and i.peso_kg is null) then
    v_motivo := 'item_sem_peso_real';   -- contrato coleta.realizada exige peso_kg
  end if;

  if v_motivo is not null then
    insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    values ('coleta.realizada', v_chave, 'loggi_flow', v_motivo);
    return new;
  end if;

  v_dados := jsonb_build_object(
    'coletado_em', to_jsonb(new.data_efetiva_coleta),
    'itens', v_itens
  ) || case when new.qtd_volumes is not null
            then jsonb_build_object('volumes', new.qtd_volumes) else '{}'::jsonb end;

  perform public.eventos_publicar(
    'coleta.realizada',
    'loggi_flow',
    jsonb_strip_nulls(v_dados),
    jsonb_build_object(
      'loggi_coleta_id', new.id,
      'supply_pedido_compra_id', new.supply_pedido_compra_id
    ) || case when new.fornecedor_id is not null
              then jsonb_build_object('singu_fornecedor_id', new.fornecedor_id) else '{}'::jsonb end,
    v_chave,
    1
  );
  return new;
end;
$$;

comment on function public.eventos_loggi_coleta() is
  'Publica coleta.realizada quando a coleta e efetivada (data_efetiva_coleta de nula para preenchida) - abre o recebimento no Estoki. Sem supply_pedido_compra_id, sem itens ou sem peso real nao publica: registra o motivo em evento_publicacao_falha.';

drop trigger if exists tr_eventos_loggi_coleta on public.coletas;
create trigger tr_eventos_loggi_coleta
  after insert or update of data_efetiva_coleta, supply_pedido_compra_id on public.coletas
  for each row execute function public.eventos_loggi_coleta();

create or replace function public.eventos_loggi_coleta_toque()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.coletas
     set supply_pedido_compra_id = supply_pedido_compra_id
   where id = new.coleta_id;
  return null;
end;
$$;

drop trigger if exists tr_eventos_loggi_coleta_toque on public.coleta_itens;
create trigger tr_eventos_loggi_coleta_toque
  after insert or update on public.coleta_itens
  for each row execute function public.eventos_loggi_coleta_toque();