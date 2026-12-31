-- E382 (freio): quantidade inteira, trava por pedido e falha a vista.
--
-- A entrega anterior (20270101070000 + 20270101080000) esta certa na regra,
-- mas o ensaio em banco descartavel mostrou tres furos no despacho:
--   (1) CONCORRENCIA: loggi_conferir_envio_parcial e STABLE e nao trava nada.
--       Duas remessas do mesmo pedido despachadas ao mesmo tempo nao se veem;
--       com autorizado 60, duas remessas de 40 passaram (80 despachados). O
--       pedido.e. a chave da serializacao: pg_advisory_xact_lock(hashtext(...))
--       tomado ANTES de conferir faz a segunda sessao esperar a primeira e
--       conferir contra o que ja saiu de verdade.
--   (2) ARREDONDAMENTO: a conferencia somava com ::integer (0.5 precisa 1;
--       59.5 depois de 0.5 virou 59 e "faltam 1"). Numeric e a conta certa, e
--       fracao em autorizacao ou em remessa e recusada (contrato: quantidade
--       e inteira > 0). Autorizacao fracionada tambem e recusada ao gravar.
--   (3) PEDIDO COM ITEM ZERO: pedido.formalizado com quantidade 0 devolvia
--       false calado: o aviso ficava sem processar, sem motivo visivel. Vira
--       falha a vista (evento_publicacao_falha) e motivo no evento_inbox.
--
-- Nada e reescrito do zero: os corpos abaixo sao os do ar/finais, com so o
-- ponto pedido mudado.
--
-- Ordem obrigatoria (as quatro sobem juntas, nesta ordem):
--   20261228210000 -> 20270101070000 -> 20270101080000 -> 20270101090000.
begin;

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
--    Corpo igual ao de 20270101080000; muda so o tipo das contas (integer ->
--    numeric) e a recusa de quantidade fracionada na remessa.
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
        'fracionado', to_char(v_item.quantidade, 'FM999999999999999990.##########'));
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

    -- ja saiu = soma das remessas PARCIAIS ja despachadas (contrato secao 4:
    -- o que consumiu autorizacao). A remessa que fechou o pedido e o resto:
    -- ela nao consumiu autorizacao e nao tira o espaco de quem vem antes.
    select coalesce(sum(x.quantidade), 0) into v_ja_saiu
      from public.entrega_itens x
      join public.entregas e on e.id = x.entrega_id
     where e.champions_pedido_id = v_pedido
       and x.champions_item_id = v_item.champions_item_id
       and e.id <> _entrega_id
       and e.deleted_at is null
       and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue')
       and not exists (
         select 1
           from public.entrega_itens y
           join public.pedido_itens pi
             on pi.pedido_id = v_pedido
            and pi.champions_item_id = y.champions_item_id
            and pi.cancelado_em is null
          where y.entrega_id = e.id
            and y.quantidade >= pi.quantidade);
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
      if coalesce(v_pend.ja_todos, 0) + coalesce((select sum(i.quantidade)
                                                    from public.entrega_itens i
                                                   where i.entrega_id = _entrega_id
                                                     and i.champions_item_id = v_pend.champions_item_id), 0) < v_pend.total then
        v_parcial := true;
        exit;
      end if;
    end loop;
  else
    v_parcial := true;
  end if;

  -- 'completo' aqui quer dizer "pode despachar": nao ha falta de autorizacao.
  -- Remessa parcial autorizada tem falta vazia, entao tambem passa.
  return jsonb_build_object(
    'completo', jsonb_array_length(v_falta) = 0 and jsonb_array_length(v_sem_total) = 0,
    'parcial', v_parcial,
    'sem_total', v_sem_total,
    'itens', v_falta);
end;
$function$;


-- -----------------------------------------------------------------------------
-- 3. Autorizacao: quantidade inteira (sem fracao) e mensagem propria.
--    Corpo igual ao de 20270101070000; muda so a validacao da quantidade.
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
-- 4. pedido.formalizado com item de quantidade zero (ou invalida) deixa de
--    voltar false calado: vira FALHA A VISTA (evento_publicacao_falha) e o
--    aviso fica com motivo no evento_inbox. Corpo igual ao de 20270101080000;
--    muda so o tratamento do item invalido e o return.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014): grava pedido_itens (total do pedido) a partir do evento da
-- inbox; a tabela nao tem escrita para anon/authenticated e so service_role chama.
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

    insert into public.pedido_itens (pedido_id, champions_item_id, quantidade, formalizado_em)
    values (
      v_pedido,
      v_item->>'champions_item_id',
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

commit;
