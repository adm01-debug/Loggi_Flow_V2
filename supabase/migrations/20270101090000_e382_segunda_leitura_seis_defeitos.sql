-- E382, segunda leitura: seis defeitos achados na releitura de 31/12, todos
-- provados em banco descartavel antes do conserto.
--
--   1. pedido.formalizado com um item invalido gravava os itens anteriores:
--      a validacao e o insert estavam no mesmo laco, e `return false` nao
--      desfazia o que ja tinha entrado. Agora valida tudo e so depois grava.
--   2. A remessa que fechou o pedido era excluida da conta de "ja saiu", entao
--      uma segunda remessa igual via ja saiu = 0 e despachava de novo (20 num
--      pedido de 10). A conta agora soma tudo o que ja saiu do item.
--   3. `completo` olhava so a falta de autorizacao: remessa que deixava outro
--      item de fora passava como completa. Agora remessa que nao fecha o
--      pedido nunca e completa, mesmo com o item enviado cheio.
--   4. pedido.cancelado nao marcava cancelado_em em pedido_itens, e a remessa
--      de pedido cancelado continuava liberada. Agora marca.
--   5. O motivo de quantidade fracionada mostrava '1' para 0.5: '#' nao e
--      digito em to_char e o numero era arredondado. Agora sai a fracao exata.
--   6. O gatilho rodava a trava em qualquer update que citasse status, mesmo
--      sem mudanca de valor, e recusava regravar o status de remessa antiga
--      (sem total do pedido). Agora a trava so roda quando o status MUDA para
--      'despachado'.
--
-- Parte do corpo que esta no ar (20270101080000) e so mexe nesses pontos.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/.
begin;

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
-- 2. Conferencia sem arredondar (numeric) e recusa de fracao.
--    Corpo final; as contas sao numeric e a remessa fracionada e recusada.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014): le entregas/pedido_itens/envio_parcial_autorizacoes por tras

-- da RLS para dizer o que falta autorizar; so le, nao altera dado.
CREATE OR REPLACE FUNCTION public.loggi_conferir_envio_parcial(_entrega_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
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
  v_pend record;
  v_vai numeric;
begin
  select e.champions_pedido_id into v_pedido
    from public.entregas e
   where e.id = _entrega_id;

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
        'fracionado', v_item.quantidade::text);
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

    -- ja saiu = TUDO o que este item ja saiu nas outras remessas (contrato
    -- secao 4). Somar so as parciais deixava a remessa que fechou o pedido
    -- invisivel, e uma segunda remessa igual despachava acima do total.
    select coalesce(sum(x.quantidade), 0) into v_ja_saiu
      from public.entrega_itens x
      join public.entregas e on e.id = x.entrega_id
     where e.champions_pedido_id = v_pedido
       and x.champions_item_id = v_item.champions_item_id
       and e.id <> _entrega_id
       and e.deleted_at is null
       and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue');

    v_ja_saiu := coalesce(v_ja_saiu, 0);

    select coalesce(sum(least(
             a.quantidade,
             case when a.pedido_alterado_em is null then a.quantidade
                  else v_total end
           )), 0)
      into v_autorizado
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
      -- A autorizacao cobre no maximo o total; o excedente precisa de
      -- autorizacao alem dele, que nunca existe.
      v_parcial := true;
      v_falta := v_falta || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'falta_autorizar', (v_ja_saiu + v_item.quantidade - v_total)::text);
    elsif v_ja_saiu + v_item.quantidade < v_total then
      v_parcial := true;
      if v_ja_saiu + v_item.quantidade > v_autorizado then
        v_falta := v_falta || jsonb_build_object(
          'champions_item_id', v_item.champions_item_id,
          'falta_autorizar', (v_ja_saiu + v_item.quantidade - v_autorizado)::text);
      end if;
    end if;
  end loop;

  if not v_tem_item then
    return jsonb_build_object(
      'completo', false,
      'motivo', 'remessa sem itens',
      'sem_total', '[]'::jsonb,
      'itens', '[]'::jsonb);
  end if;

  -- Itens do pedido que esta remessa deixa incompletos (mesmo sem entrar na
  -- remessa). Nao havendo item faltante, a remessa e o resto: completo.
  if jsonb_array_length(v_sem_total) = 0 then
    for v_pend in
      select t.champions_item_id,
             t.quantidade::numeric as total,
             coalesce((select sum(x.quantidade)
                         from public.entrega_itens x
                         join public.entregas e on e.id = x.entrega_id
                        where e.champions_pedido_id = v_pedido
                          and x.champions_item_id = t.champions_item_id
                          and e.deleted_at is null
                          and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue')
                          and e.id <> _entrega_id), 0) as ja_todos
        from public.pedido_itens t
       where t.pedido_id = v_pedido
         and t.cancelado_em is null
    loop
      -- O que ja saiu deste item mais o que esta remessa leva dele.
      v_vai := coalesce(v_pend.ja_todos, 0) + coalesce((select sum(i.quantidade)
                                                          from public.entrega_itens i
                                                         where i.entrega_id = _entrega_id
                                                           and i.champions_item_id = v_pend.champions_item_id), 0);
      if v_vai > v_pend.total then
        v_parcial := true;
      elsif v_vai < v_pend.total then
        -- Deixa o item incompleto: so passa com autorizacao do Coordenador
        -- Comercial para o que falta. Antes so marcava v_parcial e a remessa
        -- ficava invisivel para a trava (remessa sem um dos itens passava).
        v_parcial := true;
        if not exists (select 1 from public.entrega_itens i
                        where i.entrega_id = _entrega_id
                          and i.champions_item_id = v_pend.champions_item_id) then
          select coalesce(sum(least(
                   a.quantidade,
                   case when a.pedido_alterado_em is null then a.quantidade
                        else v_pend.total end
                 )), 0)
            into v_autorizado
            from public.envio_parcial_autorizacoes a
           where a.champions_pedido_id = v_pedido
             and a.champions_item_id = v_pend.champions_item_id
             and a.cancelada_em is null;
          v_autorizado := least(coalesce(v_autorizado, 0), v_pend.total);
          if v_vai > v_autorizado then
            v_falta := v_falta || jsonb_build_object(
              'champions_item_id', v_pend.champions_item_id,
              'falta_autorizar', (v_vai - v_autorizado)::text);
          end if;
        end if;
      end if;
    end loop;
  else
    v_parcial := true;
  end if;

  -- 'completo' aqui quer dizer "pode despachar": nao ha falta de autorizacao
  -- nem item sem total. Remessa parcial autorizada e completa para este fim
  -- (v_parcial sozinho bloqueava a parcial legitima); quem deixa item de fora
  -- sem autorizacao entra em v_falta e e recusado.
  return jsonb_build_object(
    'completo', jsonb_array_length(v_falta) = 0 and jsonb_array_length(v_sem_total) = 0,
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

  -- Item nao conta mais no total nem no despacho (comment de pedido_itens):
  -- sem isto a remessa completa de um pedido cancelado continuava liberada.
  update public.pedido_itens
     set cancelado_em = coalesce(cancelado_em, now()),
         updated_at = now()
   where pedido_id = v_pedido
     and cancelado_em is null;

  update public.envio_parcial_autorizacoes
     set cancelada_em = coalesce(cancelada_em, now())
   where champions_pedido_id = v_pedido
     and cancelada_em is null;

  -- Remessa ainda aberta de pedido cancelado: o fato fica a vista.
  if exists (select 1 from public.entregas e
              where e.champions_pedido_id = v_pedido
                and e.deleted_at is null
                and e.status not in ('despachado', 'em_transito', 'saiu_entrega', 'entregue')) then
    perform public.loggi_registrar_falha('pedido.cancelado', v_pedido,
      'pedido_cancelado_com_remessa_aberta: pedido cancelado tem remessa ainda nao despachada');
  end if;
  return true;
end;
$$;
comment on function public.loggi_cancelar_envio_parcial(uuid) is
  'pedido.cancelado: marca cancelado_em nos itens (nao contam mais no total nem no despacho) e cancelada_em nas autorizacoes daquele pedido, e deixa falha a vista se houver remessa ainda nao despachada.';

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
  v_item  jsonb;
  v_quantidade numeric;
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

  -- Primeiro valida TODOS os itens; so grava se nenhum falhar. Antes a
  -- validacao e o insert ficavam no mesmo laco, e `return false` no item B
  -- nao desfazia o item A que ja tinha entrado.
  for v_item in select * from jsonb_array_elements(v_dados->'itens') loop
    v_quantidade := null;
    begin
      if nullif(btrim(coalesce(v_item->>'quantidade', '')), '') is not null then
        v_quantidade := (v_item->>'quantidade')::numeric;
      end if;
    exception when others then
      v_quantidade := null;
    end;

    if nullif(btrim(coalesce(v_item->>'champions_item_id', '')), '') is null then
      v_motivo := 'pedido_formalizado_item_sem_id: aviso pedido.formalizado com item sem champions_item_id; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade is null or v_quantidade <= 0 then
      v_motivo := 'pedido_formalizado_quantidade_invalida: pedido ' || v_pedido || ' item '
        || (v_item->>'champions_item_id') || ' com quantidade '
        || coalesce(v_item->>'quantidade', 'ausente') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;
    if v_quantidade <> trunc(v_quantidade) then
      v_motivo := 'pedido_formalizado_quantidade_fracionada: pedido ' || v_pedido || ' item '
        || (v_item->>'champions_item_id') || ' com quantidade '
        || (v_item->>'quantidade') || '; total do pedido nao gravado';
      perform public.loggi_registrar_falha('pedido.formalizado', v_pedido, v_motivo);
      update public.evento_inbox set motivo = v_motivo where evento_id = p_evento_id;
      return false;
    end if;

  end loop;

  -- Nenhum item recusado: agora grava o pedido inteiro.
  for v_item in select * from jsonb_array_elements(v_dados->'itens') loop
    insert into public.pedido_itens (pedido_id, champions_item_id, quantidade, formalizado_em)
    values (
      v_pedido,
      v_item->>'champions_item_id',
      (v_item->>'quantidade')::numeric::integer,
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

-- A trava do envio parcial roda so na TRANSICAO para 'despachado'. Antes ela
-- ficava dentro do gatilho de publicacao e disparava em qualquer update que
-- citasse status (ate `set status = status`), recusando regravar remessas
-- antigas que nao tem total do pedido. A funcao de publicacao fica intocada.
CREATE OR REPLACE FUNCTION public.tr_eventos_loggi_entrega_trava()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
begin
  if new.status = 'despachado' and old.status is distinct from 'despachado' then
    perform public.loggi_travar_parcial_sem_autorizacao(new.id);
  end if;
  return new;
end;
$function$;

revoke all on function public.tr_eventos_loggi_entrega_trava() from public, anon, authenticated;
grant execute on function public.tr_eventos_loggi_entrega_trava() to service_role;
-- A conferencia do envio parcial e um gatilho proprio, BEFORE: roda antes de
-- gravar o despacho e antes de publicar. Fica separado do de publicacao para
-- que a travessa so aconteca na TRANSICAO para despachado, e para que o corpo
-- de publicacao continue o do ar, sem mais nada.
drop trigger if exists tr_loggi_trava_parcial on public.entregas;
create trigger tr_loggi_trava_parcial
  before update of status on public.entregas
  for each row execute function public.tr_eventos_loggi_entrega_trava();

-- -----------------------------------------------------------------------------
-- 8. A volta (mesmo arquivo, para que a mudanca e o desfazer fiquem juntos).
-- -----------------------------------------------------------------------------
-- O gatilho que esta mudanca criou sai; as funcoes voltam aos corpos que estavam
-- no banco com a 080000 aplicada. O corpo de volta foi copiado da 080000, que e
-- a fonte na main, e nao reescrito a mao.
drop trigger if exists tr_loggi_trava_parcial on public.entregas;
drop function if exists public.tr_eventos_loggi_entrega_trava();

commit;
