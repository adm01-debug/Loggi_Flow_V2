-- =============================================================================
-- Fato -> evento: o Loggi passa a publicar coleta.realizada, pedido.despachado e
-- pedido.entregue na malha do promo-tarefas (kit de eventos, migration
-- 20261213200000_promo_eventos.sql).
--
-- Por que existe: a adocao do kit criou outbox/inbox/eventos_publicar, mas nenhum
-- ponto do Loggi publica nada - o coordenador mediu "hoje nao emite nem consome
-- nada". A entrega entregue e o que dispara pos-venda, faturamento e cliente ativo
-- do outro lado; hoje ninguem fica sabendo.
--
-- Publicar no GATILHO, e nao numa edge, e o que o modelo do kit manda: "o evento
-- nasce na MESMA transacao do fato". Assim vale para qualquer caminho que mude o
-- status (tela, edge, sync do rastreio) e nao existe janela de fato sem evento.
--
-- Os contratos exigem ids universais que o Loggi nao tinha onde guardar
-- (champions_pedido_id, supply_pedido_compra_id) e itens por remessa
-- (champions_item_id/quantidade/peso_kg). Medido no banco em 15/12/2026: nenhuma
-- tabela ou coluna do publico tem 'pedido' no nome e nao existe tabela de itens de
-- entrega/coleta. Sem isso o evento nao passa no contrato do recebedor, entao esta
-- migration tambem cria o lugar de guardar.
--
-- Quem preenche os vinculos:
--   * `nf.autorizada` (evento 26, dono Finance) e a unica fonte deterministica do
--     `finance_nf_id` - um ID do Finance, nao o numero da NF. O gatilho desta
--     migration grava `entregas.finance_nf_id` casando o numero autorizado com
--     `entregas.nf_remessa` e o pedido.
--   * `romaneio.pronto` (evento 28, dono Estoki) grava champions_pedido_id, itens e
--     peso real na entrega casada pelo `finance_nf_id` do vinculo (com a NF como
--     reserva quando os dois numeros batem).
--   * `supply_pedido_compra_id` da coleta nao vem por evento: nenhum contrato
--     assinado pelo Loggi carrega esse id, e `triagem.ok`/`compra.emitida` nao tem
--     o Loggi como destino. A entrada e a RPC `loggi_vincular_coleta` (secao 5),
--     chamada pelo Supply/Estoki com service_role.
-- Quando o vinculo nao chega, o gatilho NAO publica e registra o motivo em
-- evento_publicacao_falha (visivel em evento_fila_saude) - silencio e o que fazia o
-- dado se perder.
-- =============================================================================
-- -----------------------------------------------------------------------------
-- 1. Onde guardar os ids universais (Parte 2.5 do kit).
-- -----------------------------------------------------------------------------
alter table public.entregas add column if not exists champions_pedido_id text;
alter table public.entregas add column if not exists finance_nf_id text;
alter table public.coletas  add column if not exists supply_pedido_compra_id text;

comment on column public.entregas.champions_pedido_id is
  'Pedido do Champions a que esta remessa pertence (id universal do kit de eventos). Nulo ate o consumo de romaneio.pronto preencher; sem ele pedido.despachado/pedido.entregue nao publicam.';
comment on column public.entregas.finance_nf_id is
  'ID da NF no Finance (ids.finance_nf_id de nf.autorizada/romaneio.pronto). Nao e o numero da NF: entregas.nf_remessa guarda o numero, este guarda o id que Champions e Finance usam para achar a nota.';
comment on column public.coletas.supply_pedido_compra_id is
  'Pedido de compra do Supply que autorizou esta coleta (id universal do kit de eventos). Gravado por loggi_vincular_coleta; sem ele coleta.realizada nao publica.';

create index if not exists entregas_champions_pedido_idx
  on public.entregas (champions_pedido_id) where champions_pedido_id is not null;
create index if not exists entregas_finance_nf_idx
  on public.entregas (finance_nf_id) where finance_nf_id is not null;
create index if not exists coletas_supply_pedido_idx
  on public.coletas (supply_pedido_compra_id) where supply_pedido_compra_id is not null;

-- -----------------------------------------------------------------------------
-- 2. Itens por remessa/coleta. Os contratos exigem `champions_item_id`,
--    `quantidade` e (coleta) `peso_kg` por item: e a base do rateio de frete por
--    peso e da conferencia no recebedor.
-- -----------------------------------------------------------------------------
create table if not exists public.entrega_itens (
  id                uuid primary key default gen_random_uuid(),
  entrega_id        uuid not null references public.entregas(id) on delete restrict,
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
  coleta_id         uuid not null references public.coletas(id) on delete restrict,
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
-- SECURITY DEFINER justificado (ADR 0014): os gatilhos rodam como o dono das
-- tabelas porque o caminho normal de escrita e a edge com service_role ou o
-- usuario autenticado sob RLS; a publicacao escreve em outbox/
-- evento_publicacao_falha, tabelas sem policy de escrita. Cada funcao fixa
-- `set search_path = ''` e referencia tudo por schema explicito, entao nao ha
-- sequestro de search_path.
--
-- Regra comum aos tres:
--   * so publica quando o vinculo e os itens existem (o contrato do recebedor
--     recusaria o resto) - sem isso, registra o motivo e SAI SEM ERRO, porque um
--     erro aqui derrubaria a atualizacao da entrega/coleta, que e o dado de valor;
--   * a chave de negocio vem do kit (chavePedidoRemessa = pedido:{id}:remessa:{id}),
--     entao o mesmo fato publicado de novo nao duplica evento.
-- -----------------------------------------------------------------------------

-- Uma entrega = uma remessa do Loggi. `entrega_total` (RN-10) = esta remessa
-- completa o pedido, isto e, nao existe OUTRA remessa do mesmo pedido ainda em
-- aberto. Remessa que ja foi entregue/finalizada nao impede a ultima de fechar o
-- pedido; contar "qualquer outra remessa viva" (versao anterior) deixava
-- entrega_total sempre falso quando o pedido saia em duas remessas, e o Finance
-- nunca comecava a cobranca.
create or replace function public.loggi_entrega_total(p_entrega_id uuid, p_pedido_id text)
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
       and e.status in ('aguardando_producao', 'pronto_despacho', 'cotacao_frete',
                        'nf_emitida', 'despachado', 'em_transito', 'saiu_entrega',
                        'ocorrencia')
  );
$$;
comment on function public.loggi_entrega_total(uuid, text) is
  'RN-10: true quando nenhuma outra remessa do mesmo pedido continua em aberto (status nao final). Fonte de entrega_total em pedido.despachado/pedido.entregue.';

-- Falha de publicacao/vinculo registrada uma vez por (tipo, chave, motivo): o
-- gatilho roda a cada toque e sem isso a tabela virava lixo repetido.
create or replace function public.loggi_registrar_falha(p_tipo text, p_chave text, p_motivo text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
  select p_tipo, p_chave, 'loggi_flow', p_motivo
   where not exists (
     select 1 from public.evento_publicacao_falha f
      where f.tipo = p_tipo
        and f.chave_negocio is not distinct from p_chave
        and f.origem = 'loggi_flow'
        and f.motivo = p_motivo
   );
$$;
comment on function public.loggi_registrar_falha(text, text, text) is
  'Registra motivo de nao publicacao/vinculo em evento_publicacao_falha sem duplicar a cada toque do gatilho.';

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

  v_chave := 'pedido:' || coalesce(new.champions_pedido_id, 'sem_pedido') || ':remessa:' || v_remessa;

  -- Ja publicado? (o vinculo e os itens podem chegar depois do status: nesse
  -- caso o fato volta a ser tentado por tr_eventos_loggi_entrega_toque)
  if exists (select 1 from public.outbox o
              where o.tipo = v_tipo and o.chave_unica = v_chave) then
    return new;
  end if;

  if v_motivo is not null then
    perform public.loggi_registrar_falha(coalesce(v_tipo, 'pedido.' || new.status::text), v_chave, v_motivo);
    return new;
  end if;

  v_dados := jsonb_build_object(
    'remessa_id', v_remessa,
    'entrega_total', public.loggi_entrega_total(new.id, new.champions_pedido_id),
    'itens', v_itens,
    'transportadora', (select t.nome_fantasia from public.transportadoras t where t.id = new.transportadora_id)
  ) || case
      when v_tipo = 'pedido.despachado' then jsonb_build_object(
        'despachado_em', coalesce(to_jsonb(new.data_despacho), to_jsonb(now())))
      else jsonb_build_object(
        'entregue_em', coalesce(to_jsonb(new.data_entrega_efetiva), to_jsonb(now())))
    end;

  if new.nf_remessa is not null then
    v_dados := v_dados || jsonb_build_object('nf_remessa', new.nf_remessa);
  end if;
  if new.codigo_rastreamento is not null then
    v_dados := v_dados || jsonb_build_object('rastreio', new.codigo_rastreamento);
  end if;
  if new.comprovante_entrega_url is not null then
    v_dados := v_dados || jsonb_build_object('comprovante_url', new.comprovante_entrega_url);
  end if;
  if new.recebedor is not null then
    v_dados := v_dados || jsonb_build_object('recebido_por', new.recebedor);
  end if;

  -- A publicacao nao pode derrubar o fato: se ela falhar (outbox, destino,
  -- constraint), a mudanca de status da entrega continua valendo e a falha fica
  -- registrada. Sem o bloco de excecao o erro subia e abortava o UPDATE do
  -- operador/sync - e o "nao derruba a atualizacao" do comentario era falso.
  begin
    perform public.eventos_publicar(
      v_tipo,
      'loggi_flow',
      jsonb_strip_nulls(v_dados),
      jsonb_strip_nulls(jsonb_build_object(
        'champions_pedido_id', new.champions_pedido_id,
        'loggi_entrega_id', new.id,
        'finance_nf_id', new.finance_nf_id
      )),
      v_chave,
      1
    );
  exception when others then
    perform public.loggi_registrar_falha(v_tipo, v_chave, 'publicacao_falhou: ' || sqlerrm);
  end;
  return new;
end;
$$;

comment on function public.eventos_loggi_entrega() is
  'Publica pedido.despachado/pedido.entregue quando a entrega muda para esse status. Nao publica sem champions_pedido_id ou itens: registra o motivo em evento_publicacao_falha e nao derruba a atualizacao. Erro da publicacao tambem e registrado, nunca propagado.';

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
    perform public.loggi_registrar_falha('coleta.realizada', v_chave, v_motivo);
    return new;
  end if;

  v_dados := jsonb_build_object(
    'coletado_em', to_jsonb(new.data_efetiva_coleta),
    'itens', v_itens
  ) || case when new.qtd_volumes is not null
            then jsonb_build_object('volumes', new.qtd_volumes) else '{}'::jsonb end;

  begin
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
  exception when others then
    perform public.loggi_registrar_falha('coleta.realizada', v_chave, 'publicacao_falhou: ' || sqlerrm);
  end;
  return new;
end;
$$;

comment on function public.eventos_loggi_coleta() is
  'Publica coleta.realizada quando a coleta e efetivada (data_efetiva_coleta preenchida) e o vinculo com o Supply ja existe - inclusive quando a efetivacao veio antes do vinculo. Sem supply_pedido_compra_id, sem itens ou sem peso real nao publica: registra o motivo em evento_publicacao_falha. Erro da publicacao tambem e registrado, nunca propagado.';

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

-- -----------------------------------------------------------------------------
-- 4. Entrada da malha: NF autorizada e romaneio pronto preenchem o vinculo.
--
-- `nf.autorizada` (evento 26, dono Finance) e a fonte do ID da NF: ids.finance_nf_id
-- + dados.numero. Casando o numero com `entregas.nf_remessa` (do mesmo pedido do
-- Champions) o Loggi passa a guardar o id que Champions/Finance usam. Sem isso o
-- contrato de pedido.despachado/entregue so teria o NUMERO da NF para oferecer
-- como finance_nf_id - e o recebedor nao acha a nota por numero.
--
-- `romaneio.pronto@1` (Estoki) traz champions_pedido_id em `ids`, finance_nf_id e os
-- itens com peso real. O elo determinista e `entregas.finance_nf_id`; quando o
-- vinculo da NF ainda nao chegou, a reserva e casar o numero da NF (somente se o
-- valor for numerico e bater com entregas.nf_remessa) - adivinhar a remessa ligaria
-- itens ao pedido errado.
--
-- Sem elo: registra o motivo em evento_publicacao_falha e deixa a linha SEM
-- processado_em, para `loggi_reprocessar_inbox()` tentar de novo (antes o evento
-- ficava parado em silencio, indistinguivel de "processado sem nada a fazer").
-- -----------------------------------------------------------------------------
create or replace function public.loggi_vincular_nf_autorizada(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_numero  text;
  v_nf_id   text;
  v_pedido  text;
  v_entrega uuid;
begin
  select nullif(btrim(i.dados->>'numero'), ''),
         nullif(btrim(i.ids->>'finance_nf_id'), ''),
         nullif(btrim(i.ids->>'champions_pedido_id'), '')
    into v_numero, v_nf_id, v_pedido
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  if v_numero is null or v_nf_id is null then
    perform public.loggi_registrar_falha('nf.autorizada', p_evento_id::text, 'nf_sem_numero_ou_id');
    return false;
  end if;

  select e.id into v_entrega
    from public.entregas e
   where e.nf_remessa = v_numero
     and e.deleted_at is null
     and (v_pedido is null
          or e.champions_pedido_id is null
          or e.champions_pedido_id = v_pedido)
   order by e.created_at
   limit 1;

  if v_entrega is null then
    perform public.loggi_registrar_falha('nf.autorizada', v_numero, 'nf_sem_entrega_no_loggi');
    return false;
  end if;

  update public.entregas
     set finance_nf_id = coalesce(finance_nf_id, v_nf_id)
   where id = v_entrega;

  return true;
end;
$$;
comment on function public.loggi_vincular_nf_autorizada(uuid) is
  'Grava entregas.finance_nf_id a partir de nf.autorizada@1, casando o numero autorizado com entregas.nf_remessa. Devolve false (e registra o motivo) quando nao ha elo.';

create or replace function public.loggi_vincular_romaneio(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nf_id    text;
  v_pedido   text;
  v_entrega  uuid;
  v_atual    text;
  v_dados    jsonb;
  v_itens    jsonb;
begin
  select nullif(btrim(i.ids->>'finance_nf_id'), ''),
         nullif(btrim(i.ids->>'champions_pedido_id'), ''),
         i.dados
    into v_nf_id, v_pedido, v_dados
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  v_itens := coalesce(v_dados->'itens', '[]'::jsonb);

  if v_pedido is null then
    perform public.loggi_registrar_falha('romaneio.pronto', p_evento_id::text, 'sem_pedido_do_champions');
    return false;
  end if;

  if v_nf_id is not null then
    select e.id into v_entrega
      from public.entregas e
     where e.finance_nf_id = v_nf_id
       and e.deleted_at is null
     order by e.created_at
     limit 1;

    if v_entrega is null and v_nf_id ~ '^[0-9]+$' then
      select e.id into v_entrega
        from public.entregas e
       where e.nf_remessa = v_nf_id
         and e.deleted_at is null
       order by e.created_at
       limit 1;
    end if;
  end if;

  if v_entrega is null then
    perform public.loggi_registrar_falha('romaneio.pronto', coalesce(v_nf_id, p_evento_id::text),
                                         'sem_entrega_para_a_nf');
    return false;
  end if;

  select e.champions_pedido_id into v_atual
    from public.entregas e where e.id = v_entrega;

  if v_atual is not null and v_atual <> v_pedido then
    perform public.loggi_registrar_falha('romaneio.pronto', coalesce(v_nf_id, p_evento_id::text),
                                         'pedido_divergente_do_vinculo');
    return false;
  end if;

  update public.entregas
     set champions_pedido_id = coalesce(champions_pedido_id, v_pedido),
         finance_nf_id       = coalesce(finance_nf_id, v_nf_id),
         volumes             = coalesce(volumes, nullif(v_dados->>'volumes', '')::integer),
         peso_kg             = coalesce(peso_kg, nullif(v_dados->>'peso_total_kg', '')::numeric)
   where id = v_entrega;

  insert into public.entrega_itens (entrega_id, champions_item_id, quantidade, peso_kg)
  select v_entrega,
         i->>'champions_item_id',
         (i->>'quantidade')::numeric,
         nullif(i->>'peso_kg', '')::numeric
    from jsonb_array_elements(v_itens) i
   where nullif(i->>'champions_item_id', '') is not null
     and nullif(i->>'quantidade', '') is not null
  on conflict (entrega_id, champions_item_id)
  do update set quantidade = excluded.quantidade,
                peso_kg    = coalesce(excluded.peso_kg, public.entrega_itens.peso_kg);

  return true;
end;
$$;
comment on function public.loggi_vincular_romaneio(uuid) is
  'Consome romaneio.pronto@1: casa a entrega por finance_nf_id (reserva: numero da NF), grava champions_pedido_id, finance_nf_id, volumes/peso e os itens com peso real. Devolve false (e registra o motivo) quando nao ha elo ou quando o pedido do romaneio diverge do vinculo existente.';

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

  -- A entrada da malha nao pode derrubar o recebimento do evento: erro de cast ou
  -- de constraint vira falha registrada e a linha fica para reprocessar.
  begin
    if v_tipo like 'nf.autorizada%' then
      v_ok := public.loggi_vincular_nf_autorizada(p_evento_id);
    elsif v_tipo like 'romaneio.pronto%' then
      v_ok := public.loggi_vincular_romaneio(p_evento_id);
    else
      return false;
    end if;
  exception when others then
    perform public.loggi_registrar_falha(v_tipo, p_evento_id::text, 'vinculo_falhou: ' || sqlerrm);
    return false;
  end;

  if v_ok then
    update public.evento_inbox set processado_em = now() where evento_id = p_evento_id;
  end if;
  return v_ok;
end;
$$;
comment on function public.loggi_processar_inbox(uuid) is
  'Despacha um evento da malha para o vinculo certo (nf.autorizada -> finance_nf_id; romaneio.pronto -> pedido + itens). Marca processado_em so quando vinculou.';

create or replace function public.loggi_reprocessar_inbox(p_limite int default 500)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_total int := 0;
begin
  for v_id in select i.evento_id
                from public.evento_inbox i
               where i.processado_em is null
                 and (i.tipo like 'nf.autorizada%' or i.tipo like 'romaneio.pronto%')
               order by i.recebido_em
               limit greatest(coalesce(p_limite, 500), 1)
  loop
    if public.loggi_processar_inbox(v_id) then
      v_total := v_total + 1;
    end if;
  end loop;
  return v_total;
end;
$$;
comment on function public.loggi_reprocessar_inbox(int) is
  'Retenta os eventos da malha que ficaram sem vinculo (romaneio chegou antes da NF, entrega criada depois). Devolve quantos vinculou.';

create or replace function public.eventos_loggi_vinculo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.loggi_processar_inbox(new.evento_id);
  return null;
end;
$$;

comment on function public.eventos_loggi_vinculo() is
  'Gatilho de entrada da malha: delega para loggi_processar_inbox, que grava o vinculo e deixa os gatilhos de publicacao concluirem pedido.despachado/pedido.entregue. Sem elo o evento fica sem processado_em e o motivo em evento_publicacao_falha.';

drop trigger if exists tr_eventos_loggi_vinculo on public.evento_inbox;
create trigger tr_eventos_loggi_vinculo
  after insert on public.evento_inbox
  for each row execute function public.eventos_loggi_vinculo();

-- -----------------------------------------------------------------------------
-- 5. Vinculo da coleta com o Supply.
--
-- Nenhum contrato assinado pelo Loggi carrega supply_pedido_compra_id, e sem ele -
-- e sem itens com peso real - `coleta.realizada` NUNCA publica (era o buraco: o
-- gatilho existia, o dado nunca chegava). A entrada passa a ser esta RPC, chamada
-- com service_role por quem conhece o pedido de compra (Supply/Estoki) assim que a
-- coleta e agendada naquela compra. Gravar depois da coleta efetivada tambem
-- publica: o gatilho roda no UPDATE desta funcao.
-- -----------------------------------------------------------------------------
create or replace function public.loggi_vincular_coleta(
  p_coleta_id uuid,
  p_supply_pedido_compra_id text,
  p_itens jsonb default '[]'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existe boolean;
begin
  if nullif(btrim(coalesce(p_supply_pedido_compra_id, '')), '') is null then
    raise exception 'supply_pedido_compra_id_obrigatorio' using errcode = '22023';
  end if;

  select exists (select 1 from public.coletas c
                  where c.id = p_coleta_id and c.deleted_at is null)
    into v_existe;
  if not v_existe then
    raise exception 'coleta_inexistente: %', p_coleta_id using errcode = '22023';
  end if;

  if p_itens is not null and jsonb_typeof(p_itens) = 'array' then
    insert into public.coleta_itens (coleta_id, champions_item_id, quantidade, peso_kg)
    select p_coleta_id,
           i->>'champions_item_id',
           (i->>'quantidade')::numeric,
           nullif(i->>'peso_kg', '')::numeric
      from jsonb_array_elements(p_itens) i
     where nullif(i->>'champions_item_id', '') is not null
       and nullif(i->>'quantidade', '') is not null
    on conflict (coleta_id, champions_item_id)
    do update set quantidade = excluded.quantidade,
                  peso_kg    = coalesce(excluded.peso_kg, public.coleta_itens.peso_kg);
  end if;

  update public.coletas
     set supply_pedido_compra_id = coalesce(supply_pedido_compra_id, btrim(p_supply_pedido_compra_id))
   where id = p_coleta_id;

  return true;
end;
$$;
comment on function public.loggi_vincular_coleta(uuid, text, jsonb) is
  'Grava o pedido de compra do Supply e os itens (com peso real) numa coleta do Loggi; e a entrada de coleta.realizada. Chamar com service_role. Itens aceitos: [{champions_item_id, quantidade, peso_kg}].';

revoke all on function public.loggi_vincular_coleta(uuid, text, jsonb) from public;
revoke all on function public.loggi_vincular_coleta(uuid, text, jsonb) from anon;
revoke all on function public.loggi_vincular_coleta(uuid, text, jsonb) from authenticated;
grant execute on function public.loggi_vincular_coleta(uuid, text, jsonb) to service_role;
