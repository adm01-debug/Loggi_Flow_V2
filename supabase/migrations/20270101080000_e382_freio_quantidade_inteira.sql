-- E382 (freio): envio parcial inteiro, trava por pedido e falha a vista.
--
-- QUATRO MUDANCAS QUE SOBEM JUNTAS (contrato E382, secao 4):
--   (1) CONCORRENCIA: loggi_conferir_envio_parcial e STABLE e nao trava nada.
--       Duas remessas do mesmo pedido despachadas ao mesmo tempo nao se veem;
--       com autorizado 60, duas remessas de 40 passaram (80 despachados). O
--       pedido e a chave da serializacao: pg_advisory_xact_lock(hashtext(...))
--       tomado ANTES de conferir faz a segunda sessao esperar a primeira e
--       conferir contra o que ja saiu de verdade.
--   (2) ARREDONDAMENTO: a conferencia somava com ::integer (0.5 precisa 1;
--       59.5 depois de 0.5 virou 59 e "faltam 1"). Numeric e a conta certa, e
--       fracao em autorizacao ou em remessa e recusada (contrato: quantidade
--       e inteira > 0). Autorizacao fracionada tambem e recusada ao gravar.
--   (3) PEDIDO COM ITEM ZERO: pedido.formalizado com quantidade 0 devolvia
--       false calado: o aviso ficava sem processar, sem motivo visivel. Vira
--       falha a vista (evento_publicacao_falha) e motivo no evento_inbox.
--   (4) LEITURA: envio_parcial_autorizacoes e pedido_itens so leem com papel
--       (pode_ler_dado_sensivel), nunca using (true).
--
-- Esta e a QUARTA migration da entrega e a UNICA a trazer o delta: vem
-- DEPOIS de 20270101060000 e 20270101070000, que ficam intocadas. As pecas
-- abaixo redefinem corpos que ja existem (nas duas anteriores ou no ar) e
-- acrescentam so o que o freio exige.
--
-- Nada e reescrito do zero: os corpos abaixo sao os do ar, com so o ponto
-- pedido mudado. Conferido com compara-funcoes.py: "Nada some."
--
-- Ordem obrigatoria (as quatro sobem juntas, nesta ordem):
--   20261228210000 -> 20270101060000 -> 20270101070000 -> 20270101080000.
begin;

-- -----------------------------------------------------------------------------
-- 0. O total do pedido e as pecas do despacho que a conferencia le. A
--    20270101070000 ja as cria; repetir aqui com "if not exists" deixa esta
--    migration de pe sozinha numa base que ainda nao recebeu as anteriores.
-- -----------------------------------------------------------------------------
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
  pedido_alterado_em    timestamptz,
  unique (champions_decisao_id, champions_item_id)
);
create index if not exists envio_parcial_por_pedido_idx
  on public.envio_parcial_autorizacoes (champions_pedido_id, champions_item_id);
alter table public.envio_parcial_autorizacoes enable row level security;
drop policy if exists "Leitura de autorizacoes de envio parcial" on public.envio_parcial_autorizacoes;
drop policy if exists "E382 envio_parcial leitura com papel" on public.envio_parcial_autorizacoes;
create policy "E382 envio_parcial leitura com papel"
  on public.envio_parcial_autorizacoes for select
  to authenticated
  using (public.pode_ler_dado_sensivel(auth.uid()));
revoke all on public.envio_parcial_autorizacoes from anon, authenticated;
grant select on public.envio_parcial_autorizacoes to authenticated;
grant all on public.envio_parcial_autorizacoes to service_role;
alter table public.envio_parcial_autorizacoes
  add column if not exists pedido_alterado_em timestamptz;
do $e382$
begin
  if to_regprocedure('public.loggi_conferir_envio_parcial(uuid)') is not null then
    revoke all on function public.loggi_conferir_envio_parcial(uuid) from public, anon;
    grant execute on function public.loggi_conferir_envio_parcial(uuid) to authenticated, service_role;
  end if;
  if to_regprocedure('public.loggi_travar_parcial_sem_autorizacao(uuid)') is not null then
    revoke all on function public.loggi_travar_parcial_sem_autorizacao(uuid) from public, anon;
    grant execute on function public.loggi_travar_parcial_sem_autorizacao(uuid) to authenticated, service_role;
  end if;
end
$e382$;


-- -----------------------------------------------------------------------------
-- 1. Trava por pedido antes de conferir.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014): chamada pelo gatilho de entregas; o
-- advisory lock e por pedido (chave do pedido), nao da tabela.
CREATE OR REPLACE FUNCTION public.loggi_travar_parcial_sem_autorizacao(_entrega_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_pedido     text;
  v_conferencia jsonb;
begin
  select e.champions_pedido_id into v_pedido
    from public.entregas e
   where e.id = _entrega_id;

  -- Trava por pedido ANTES de conferir: duas remessas do mesmo pedido
  -- despachando ao mesmo tempo passam uma de cada vez; a segunda ja ve a
  -- primeira confirmada quando for conferir. Sem pedido nao ha o que
  -- serializar (a remessa e completa por definicao).
  if v_pedido is not null then
    perform pg_advisory_xact_lock(hashtext('e382:envio_parcial:' || v_pedido));
  end if;

  if to_regclass('public.pedido_itens') is null
     or to_regclass('public.envio_parcial_autorizacoes') is null
     or to_regprocedure('public.loggi_conferir_envio_parcial(uuid)') is null then
    return;
  end if;

  v_conferencia := public.loggi_conferir_envio_parcial(_entrega_id);
  -- Motivos proprios (total desconhecido, remessa sem itens) vem primeiro:
  -- sem eles a conferencia nao consegue dizer se a remessa fecha o pedido.
  if v_conferencia ? 'motivo' then
    if v_conferencia->>'motivo' like 'total do pedido%' then
      raise exception 'envio_parcial_sem_total_do_pedido: o sistema ainda nao recebeu o total deste pedido (pedido.formalizado); nao da para dizer se a remessa fecha o pedido'
        using errcode = '42501';
    end if;
    -- So a remessa sem pedido do Champions passa (forca o resto do contrato).
    if v_conferencia->>'motivo' = 'remessa sem pedido do Champions' then
      return;
    end if;
    raise exception 'envio_parcial_nao_autorizado: remessa sem itens; nao da para conferir o envio parcial'
      using errcode = '42501';
  end if;
  if jsonb_array_length(coalesce(v_conferencia->'sem_total', '[]'::jsonb)) > 0 then
    raise exception 'envio_parcial_sem_total_do_pedido: o sistema ainda nao recebeu o total deste pedido (pedido.formalizado); nao da para dizer se a remessa fecha o pedido'
      using errcode = '42501';
  end if;
  -- 'fecha' = todos os itens do pedido completos (despachado + remessa): nunca
  -- exige autorizacao, passa direto.
  if coalesce((v_conferencia->>'fecha')::boolean, false)
     and jsonb_array_length(coalesce(v_conferencia->'itens', '[]'::jsonb)) = 0 then
    return;
  end if;
  -- Parcial autorizada (itens da remessa dentro do autorizado): a
  -- conferencia nao lista falta; passa. Remessa sem pedido do Champions
  -- traz motivo proprio e nunca chega a conferencia de itens.
  if v_conferencia->>'motivo' is null
     and jsonb_array_length(coalesce(v_conferencia->'itens', '[]'::jsonb)) = 0
     and jsonb_array_length(coalesce(v_conferencia->'sem_total', '[]'::jsonb)) = 0 then
    return;
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(v_conferencia->'itens', '[]'::jsonb)) x
              where x ? 'fracionado') then
    raise exception 'envio_parcial_quantidade_fracionada: a remessa tem quantidade fracionada para %',
      (select string_agg(x->>'champions_item_id' || ' (' || (x->>'fracionado') || ')', ', ')
         from jsonb_array_elements(v_conferencia->'itens') x
        where x ? 'fracionado')
      using errcode = '42501';
  end if;
  if jsonb_array_length(coalesce(v_conferencia->'itens', '[]'::jsonb)) > 0 then
    raise exception 'envio_parcial_acima_do_autorizado: falta autorizacao de envio parcial para %',
      (select string_agg(x->>'champions_item_id' || ' (faltam ' || (x->>'falta_autorizar') || ')', ', ')
         from jsonb_array_elements(v_conferencia->'itens') x
        where not (x ? 'fracionado'))
      using errcode = '42501';
  end if;
  raise exception 'envio_parcial_nao_autorizado: esta remessa deixa o pedido incompleto e o pedido nao tem envio parcial autorizado'
    using errcode = '42501';
end;
$function$
;

-- -----------------------------------------------------------------------------
-- O despacho do inbox passa a ter os tratadores do pedido (antes so nf e
-- romaneio): sem isso o pedido.formalizado nunca chegava ao guardar e o
-- total do pedido nao existia para conferir o parcial.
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
      -- A funcao que aplica pedido.alterado ainda nao existe (o teste cria um
      -- stub). Sem a guarda, o plpgsql quebraria a chamada no primeiro aviso.
      if to_regprocedure('public.loggi_aplicar_pedido_alterado(uuid)') is null then
        perform public.loggi_registrar_falha(v_tipo, p_evento_id::text,
          'sem_tratador: loggi_aplicar_pedido_alterado(uuid) nao existe');
        return false;
      end if;
      execute 'select public.loggi_aplicar_pedido_alterado($1)' into v_ok using p_evento_id;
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

  if v_ok is null then
    v_ok := false;
  end if;

  if v_ok then
    update public.evento_inbox set processado_em = now(), motivo = null where evento_id = p_evento_id;
    update public.evento_inbox_erros set resolvido_em = now()
     where evento_id = p_evento_id and resolvido_em is null;
  end if;
  return v_ok;
end;
$function$
;

-- 2. Conferencia sem arredondar (numeric) e recusa de fracao.
--    Corpo final; as contas sao numeric e a remessa fracionada e recusada.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014): le entregas/pedido_itens/envio_parcial_autorizacoes por tras
-- da RLS para dizer o que falta autorizar; so le, nao altera dado.
create or replace function public.loggi_conferir_envio_parcial(_entrega_id uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to ''
as $function$
declare
  v_pedido text;
  v_item record;
  v_total numeric;
  v_ja_saiu numeric;
  v_autorizado numeric;
  v_falta jsonb := '[]'::jsonb;
  v_sem_total jsonb := '[]'::jsonb;
  v_tem_item boolean := false;
  v_parcial boolean := false;
  v_fecha boolean;
  v_remessa_toda jsonb := '[]'::jsonb;
  v_negado jsonb := '[]'::jsonb;
  v_igual_total jsonb := '[]'::jsonb;
  v_pend record;
begin
  -- Base sem as pecas do despacho (pedido_itens e autorizacoes): nao ha
  -- total nem autorizacao a conferir; a remessa nao e recusada por aqui.
  if to_regclass('public.pedido_itens') is null
     or to_regclass('public.envio_parcial_autorizacoes') is null then
    return jsonb_build_object('completo', true, 'motivo', 'remessa sem pedido do Champions', 'itens', '[]'::jsonb);
  end if;

  select e.champions_pedido_id into v_pedido
    from public.entregas e
   where e.id = _entrega_id;

  if v_pedido is null then
    return jsonb_build_object('completo', true, 'motivo', 'remessa sem pedido do Champions', 'itens', '[]'::jsonb);
  end if;

  -- Pedido sem total formalizado: o sistema ainda nao sabe o que fecha.
  if not exists (select 1 from public.pedido_itens t where t.pedido_id = v_pedido and t.cancelado_em is null) then
    return jsonb_build_object('completo', false, 'motivo', 'total do pedido nao recebido (pedido.formalizado)', 'itens', '[]'::jsonb);
  end if;

  for v_item in
    select i.champions_item_id, sum(i.quantidade) as quantidade
      from public.entrega_itens i
     where i.entrega_id = _entrega_id
     group by i.champions_item_id
  loop
    v_tem_item := true;

    -- Quantidade e inteira (contrato): fracao na remessa e recusada com
    -- motivo proprio, em vez de arredondar a conta.
    if v_item.quantidade <> trunc(v_item.quantidade) then
      v_falta := v_falta || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'fracionado', to_char(v_item.quantidade, 'FM999999999999999990.99'));
      v_parcial := true;
      continue;
    end if;

    select coalesce(sum(t.quantidade), 0) into v_total
      from public.pedido_itens t
     where t.pedido_id = v_pedido
       and t.champions_item_id = v_item.champions_item_id
       and t.cancelado_em is null;
    v_total := coalesce(v_total, 0);

    if v_total = 0 then
      v_sem_total := v_sem_total || to_jsonb(v_item.champions_item_id);
      continue;
    end if;

    -- ja saiu = soma de TODAS as remessas ja despachadas do pedido menos esta
    -- (inclusive a que levou o total do item): o que ja saiu nao sai de novo.
    select coalesce(sum(x.quantidade), 0) into v_ja_saiu
      from public.entrega_itens x
      join public.entregas e on e.id = x.entrega_id
     where e.champions_pedido_id = v_pedido
       and x.champions_item_id = v_item.champions_item_id
       and e.id <> _entrega_id
       and e.deleted_at is null
       and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue');
    v_ja_saiu := coalesce(v_ja_saiu, 0);

    select coalesce(sum(a.quantidade), 0) into v_autorizado
      from public.envio_parcial_autorizacoes a
     where a.champions_pedido_id = v_pedido
       and a.champions_item_id = v_item.champions_item_id
       and a.cancelada_em is null;
    v_autorizado := coalesce(v_autorizado, 0);

    -- O autorizado vale o menor entre o autorizado e o total atual
    -- (pedido.alterado reduz o total: o que passou do total nao vale).
    v_autorizado := least(v_autorizado, v_total);

    if v_ja_saiu + v_item.quantidade > v_total then
      -- Passou do total: e sempre parcial (o total do pedido nao permite).
      v_parcial := true;
      v_falta := v_falta || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'falta_autorizar', (v_ja_saiu + v_item.quantidade - v_total)::text);
    elsif v_ja_saiu + v_item.quantidade < v_total then
      -- Remessa nao leva o total do item: so passa se o que ja saiu mais
      -- esta remessa couber no autorizado. O pedido pode sair em partes.
      v_parcial := true;
      if v_ja_saiu + v_item.quantidade > v_autorizado then
        v_falta := v_falta || jsonb_build_object(
          'champions_item_id', v_item.champions_item_id,
          'falta_autorizar', (v_ja_saiu + v_item.quantidade - v_autorizado)::text);
        v_negado := v_negado || to_jsonb(v_item.champions_item_id);
      else
        v_remessa_toda := v_remessa_toda || to_jsonb(v_item.champions_item_id);
      end if;
    else
      v_igual_total := v_igual_total || to_jsonb(v_item.champions_item_id);
    end if;
  end loop;

  if not v_tem_item then
    return jsonb_build_object(
      'completo', false,
      'motivo', 'remessa sem itens',
      'sem_total', '[]'::jsonb,
      'itens', '[]'::jsonb);
  end if;

  -- Item da remessa que chega exatamente ao total do proprio item: so sai
  -- sem autorizacao quando TODOS os itens do pedido fecham com esta remessa
  -- (remessa que fecha o pedido). Se o pedido nao fecha, vale a regra do
  -- parcial: o que ja saiu mais esta remessa tem de caber no autorizado.
  v_fecha := true;
  for v_pend in
    select t.champions_item_id,
           t.quantidade::numeric as total,
           coalesce((select sum(x.quantidade)
                       from public.entrega_itens x
                       join public.entregas e on e.id = x.entrega_id
                      where e.champions_pedido_id = v_pedido
                        and x.champions_item_id = t.champions_item_id
                        and e.deleted_at is null
                        and (e.id = _entrega_id
                             or e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue'))), 0) as ja_todos
      from public.pedido_itens t
     where t.pedido_id = v_pedido
       and t.cancelado_em is null
  loop
    if v_pend.ja_todos < v_pend.total then
      v_fecha := false;
    end if;
  end loop;
  for v_pend in
    select (j.value #>> '{}') as item
      from jsonb_array_elements(v_igual_total) j
  loop
    select coalesce(sum(t.quantidade), 0) into v_total
      from public.pedido_itens t
     where t.pedido_id = v_pedido
       and t.champions_item_id = v_pend.item
       and t.cancelado_em is null;
    select coalesce(sum(x.quantidade), 0) into v_ja_saiu
      from public.entrega_itens x
      join public.entregas e on e.id = x.entrega_id
     where e.champions_pedido_id = v_pedido
       and x.champions_item_id = v_pend.item
       and e.id <> _entrega_id
       and e.deleted_at is null
       and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue');
    select coalesce(sum(a.quantidade), 0) into v_autorizado
      from public.envio_parcial_autorizacoes a
     where a.champions_pedido_id = v_pedido
       and a.champions_item_id = v_pend.item
       and a.cancelada_em is null;
    v_autorizado := least(coalesce(v_autorizado, 0), v_total);
    if not v_fecha and coalesce(v_ja_saiu, 0) + coalesce((select sum(i.quantidade)
                                            from public.entrega_itens i
                                           where i.entrega_id = _entrega_id
                                             and i.champions_item_id = v_pend.item), 0)
         > v_autorizado then
      v_parcial := true;
      v_falta := v_falta || jsonb_build_object(
        'champions_item_id', v_pend.item,
        'falta_autorizar', (coalesce(v_ja_saiu, 0)
                            + coalesce((select sum(i.quantidade)
                                          from public.entrega_itens i
                                         where i.entrega_id = _entrega_id
                                           and i.champions_item_id = v_pend.item), 0)
                            - v_autorizado)::text);
    end if;
  end loop;

  -- 'fecha' = todos os itens do pedido atingem o total com esta remessa.
  -- So entao o resto pode sair sem autorizacao (contrato E382, secao 4).
  v_fecha := true;
  for v_item in
    select t.champions_item_id,
           t.quantidade::numeric as total,
           coalesce((select sum(x.quantidade)
                       from public.entrega_itens x
                       join public.entregas e on e.id = x.entrega_id
                      where e.champions_pedido_id = v_pedido
                        and x.champions_item_id = t.champions_item_id
                        and e.deleted_at is null
                        and (e.id = _entrega_id
                             or e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue'))), 0) as ja_todos
      from public.pedido_itens t
     where t.pedido_id = v_pedido
       and t.cancelado_em is null
  loop
    if v_item.ja_todos < v_item.total then
      v_fecha := false;
    end if;
  end loop;

  -- Itens que chegaram exatamente ao total e nao foram para a falta
  -- contam como cobertos (o autorizado cobriu): o pedido fecha e eles nao
  -- pedem o resto do pedido.
  if not v_fecha then
    for v_pend in
      select (j.value #>> '{}') as item
        from jsonb_array_elements(v_igual_total) j
    loop
        if not exists (select 1 from jsonb_array_elements(v_falta) y
                      where y->>'champions_item_id' = v_pend.item)
         and not exists (select 1 from jsonb_array_elements(v_remessa_toda) r
                          where r = to_jsonb(v_pend.item))
      then
        v_remessa_toda := v_remessa_toda || to_jsonb(v_pend.item);
      end if;
    end loop;
  end if;

  -- Pedido que nao fecha e item da remessa que nao cabe no autorizado
  -- (nenhum item da remessa ficou coberto): aponta o que falta do pedido,
  -- sem repetir o item ja apontado nem o item que a remessa levou ao total.
  -- Assim a recusa diz qual item falta e quanto falta autorizar.
  if not v_fecha
     and exists (select 1 from jsonb_array_elements(v_negado) r)
     and not exists (select 1 from jsonb_array_elements(v_remessa_toda) r) then
    for v_item in
      select t.champions_item_id,
             t.quantidade::numeric as total,
             coalesce((select sum(x.quantidade)
                         from public.entrega_itens x
                         join public.entregas e on e.id = x.entrega_id
                        where e.champions_pedido_id = v_pedido
                          and x.champions_item_id = t.champions_item_id
                          and e.deleted_at is null
                          and (e.id = _entrega_id
                               or e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue'))), 0) as ja_todos
        from public.pedido_itens t
       where t.pedido_id = v_pedido
         and t.cancelado_em is null
    loop
      if v_item.ja_todos < v_item.total
         and not exists (select 1 from jsonb_array_elements(v_falta) y
                          where y->>'champions_item_id' = v_item.champions_item_id)
         and not exists (select 1 from jsonb_array_elements(v_remessa_toda) r
                          where r = to_jsonb(v_item.champions_item_id))
      then
        v_falta := v_falta || jsonb_build_object(
          'champions_item_id', v_item.champions_item_id,
          'falta_autorizar', (v_item.total - v_item.ja_todos)::text);
      end if;
    end loop;
  end if;

  -- 'fecha' = todos os itens do pedido com o que ja saiu mais esta remessa
  -- no total. Se ha item da remessa igual ao total e o pedido nao fecha,
  -- ele so passa se couber no autorizado (ja contabilizado acima).
  return jsonb_build_object(
    'completo', v_fecha and jsonb_array_length(v_falta) = 0 and jsonb_array_length(v_sem_total) = 0,
    'fecha', v_fecha,
    'parcial', v_parcial,
    'sem_total', v_sem_total,
    'itens', v_falta);
end;
$function$;
-- -----------------------------------------------------------------------------
-- 3. Tabela de autorizacao e leitura por papel.
-- -----------------------------------------------------------------------------
-- Onde a autorizacao fica guardada (igual a 20270101070000, ja com leitura por papel).
-- -----------------------------------------------------------------------------
-- A tabela envio_parcial_autorizacoes ja nasce em 20270101060000 (e o
-- pedido_alterado_em em 20270101070000). Aqui so o que o freio exige: a
-- leitura deixa de ser using (true) e passa a exigir papel.
alter table public.envio_parcial_autorizacoes enable row level security;
drop policy if exists "Leitura de autorizacoes de envio parcial" on public.envio_parcial_autorizacoes;
drop policy if exists "E382 envio_parcial leitura com papel" on public.envio_parcial_autorizacoes;
create policy "E382 envio_parcial leitura com papel"
  on public.envio_parcial_autorizacoes for select
  to authenticated
  using (public.pode_ler_dado_sensivel(auth.uid()));
revoke all on public.envio_parcial_autorizacoes from anon, authenticated;
grant select on public.envio_parcial_autorizacoes to authenticated;
grant all on public.envio_parcial_autorizacoes to service_role;

-- -----------------------------------------------------------------------------
-- 4. A regra: quanto ainda pode sair daquele item.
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

  if to_regclass('public.envio_parcial_autorizacoes') is null
     or to_regclass('public.pedido_itens') is null then
    return false;
  end if;

  update public.envio_parcial_autorizacoes
     set cancelada_em = coalesce(cancelada_em, now())
   where champions_pedido_id = v_pedido
     and cancelada_em is null;
  -- Pedido cancelado nao segue contando como total valido na conferencia: os
  -- itens dele tambem ficam marcados (sem apagar a linha).
  update public.pedido_itens
     set cancelado_em = coalesce(cancelado_em, now())
   where pedido_id = v_pedido
     and cancelado_em is null;
  return true;
end;
$$;
comment on function public.loggi_cancelar_envio_parcial(uuid) is
  'pedido.cancelado: marca cancelada_em nas autorizacoes daquele pedido, para que nenhuma remessa parcial nova seja aceita depois do cancelamento.';

revoke all on function public.loggi_cancelar_envio_parcial(uuid) from public, anon, authenticated;
grant execute on function public.loggi_cancelar_envio_parcial(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 5. Tratador do aviso: quantidade inteira > 0, sem fracao.
-- -----------------------------------------------------------------------------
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
    -- Contrato: quantidade e inteira. Fracao na autorizacao e recusada (antes
    -- 0.4 + 0.4 virava 0.8 gravado e a remessa de 1 passava).
    if v_quantidade <> trunc(v_quantidade) then
      raise exception 'envio_parcial_quantidade_fracionada: autorizacao com quantidade fracionada para % (% )',
        v_item->>'champions_item_id', v_quantidade using errcode = '22023';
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
  'Consome pedido.decisao_tomada@1 com assunto envio_parcial: guarda o que foi autorizado por item (sem somar o mesmo aviso duas vezes). Recusa/desistencia nao autoriza. Quantidade tem de ser inteira > 0. Outro assunto responde false (sem tratador).';

revoke all on function public.loggi_guardar_envio_parcial(uuid) from public, anon, authenticated;
grant execute on function public.loggi_guardar_envio_parcial(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 6. pedido.formalizado com item de quantidade zero (ou invalida).
-- -----------------------------------------------------------------------------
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
  v_quantidade numeric;
  x jsonb;
  v_motivo text;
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

  -- Primeiro confere TODOS os itens: um item invalido no meio nao pode deixar
  -- gravada a parte valida do total. So depois de validar tudo e que grava.
  for x in select * from jsonb_array_elements(v_dados->'itens') loop
    v_quantidade := null;
    begin
      if nullif(btrim(coalesce(x->>'quantidade', '')), '') is not null then
        v_quantidade := (x->>'quantidade')::numeric;
      end if;
    exception when others then
      v_quantidade := null;
    end;
    if nullif(btrim(coalesce(x->>'champions_item_id', '')), '') is null then
      v_motivo := 'pedido_formalizado_item_sem_id: pedido ' || v_pedido
        || ' veio com item sem champions_item_id; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade is null or v_quantidade <= 0 then
      v_motivo := 'pedido_formalizado_quantidade_invalida: pedido ' || v_pedido || ' item '
        || (x->>'champions_item_id') || ' com quantidade '
        || coalesce(x->>'quantidade', 'ausente') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade <> trunc(v_quantidade) then
      v_motivo := 'pedido_formalizado_quantidade_fracionada: pedido ' || v_pedido || ' item '
        || (x->>'champions_item_id') || ' com quantidade '
        || (x->>'quantidade') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
  end loop;

  for x in select * from jsonb_array_elements(v_dados->'itens') loop
    v_quantidade := null;
    begin
      if nullif(btrim(coalesce(x->>'quantidade', '')), '') is not null then
        v_quantidade := (x->>'quantidade')::numeric;
      end if;
    exception when others then
      v_quantidade := null;
    end;

    if nullif(btrim(coalesce(x->>'champions_item_id', '')), '') is null then
      v_motivo := 'pedido_formalizado_item_sem_id: aviso pedido.formalizado com item sem champions_item_id; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade is null or v_quantidade <= 0 then
      v_motivo := 'pedido_formalizado_quantidade_invalida: pedido ' || v_pedido || ' item '
        || (x->>'champions_item_id') || ' com quantidade '
        || coalesce(x->>'quantidade', 'ausente') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade <> trunc(v_quantidade) then
      v_motivo := 'pedido_formalizado_quantidade_fracionada: pedido ' || v_pedido || ' item '
        || (x->>'champions_item_id') || ' com quantidade '
        || (x->>'quantidade') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;

    insert into public.pedido_itens (pedido_id, champions_item_id, quantidade, formalizado_em)
    values (
      v_pedido,
      x->>'champions_item_id',
      v_quantidade::integer,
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
comment on function public.loggi_guardar_pedido_formalizado(uuid) is
  'E382: grava o total de cada item do pedido (pedido.formalizado v2). Roda dentro de loggi_processar_inbox. Item com quantidade zero/negativa/fracionada/ausente nao grava o pedido: registra falha em evento_publicacao_falha e motivo no evento_inbox.';
revoke all on function public.loggi_guardar_pedido_formalizado(uuid) from public, anon;
grant execute on function public.loggi_guardar_pedido_formalizado(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 7. Gatilho de publicacao: corpo do ar + trava no despacho.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.eventos_loggi_entrega()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  -- E382: despacho confere o envio parcial contra o total do pedido (contrato
  -- secao 4). Recusa (42501) ANTES de publicar; o resto do gatilho e o do ar.
  if v_tipo = 'pedido.despachado'
     and (tg_op = 'INSERT' or old.status is distinct from 'despachado'
          or old.champions_pedido_id is distinct from new.champions_pedido_id) then
    perform public.loggi_travar_parcial_sem_autorizacao(new.id);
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

  -- O vencimento do cliente conta desta data (RN-10): sem a data real o fato
  -- espera, com o motivo a vista, e sai quando a data for preenchida.
  if v_motivo is null and v_tipo = 'pedido.entregue' and new.data_entrega_efetiva is null then
    v_motivo := 'entregue_sem_data_real';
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
$function$;

-- O gatilho e recriado igual ao do ar (20261228210000:116-119): em base que nasce
-- do zero ele nao existe, e sem ele nem a publicacao nem a trava rodam. Em
-- producao e idempotente (drop + create).
drop trigger if exists tr_eventos_loggi_entrega on public.entregas;
create trigger tr_eventos_loggi_entrega
  after insert or update of status, champions_pedido_id, data_entrega_efetiva on public.entregas
  for each row execute function public.eventos_loggi_entrega();

commit;
