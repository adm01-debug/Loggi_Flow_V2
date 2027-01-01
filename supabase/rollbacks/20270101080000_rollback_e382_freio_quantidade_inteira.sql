-- Desfazer de 20270101080000_e382_freio_quantidade_inteira.sql.
--
-- Devolve, exatamente como estavam em 20270101070000 (e 20270101060000 para
-- loggi_guardar_envio_parcial), os corpos que a 080000 trocou:
--   loggi_travar_parcial_sem_autorizacao, loggi_conferir_envio_parcial,
--   loggi_guardar_envio_parcial, loggi_guardar_pedido_formalizado e
--   eventos_loggi_entrega, alem da configuracao search_path e dos acessos
--   dessas funcoes.
-- A 080000 nao criou tabela, coluna, policy, indice ou funcao nova: so
-- trocou corpos e acessos. Nada mais a retirar.

\set ON_ERROR_STOP on
begin;

do $e382$
declare
  v_dono text;
begin
  if to_regclass('public.pedido_itens') is null
     or to_regclass('public.envio_parcial_autorizacoes') is null then
    return;
  end if;
  select pg_get_userbyid(p.proowner) into v_dono from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = 'loggi_travar_parcial_sem_autorizacao' and p.pronargs = 1;
  if v_dono is null then
    return;
  end if;
  if not (select rolsuper from pg_roles where rolname = current_user)
     and not pg_has_role(current_user, v_dono, 'USAGE')
     and current_user <> v_dono then
    raise notice 'e382 rollback: conta % nao e dona das funcoes (%); nada a recriar', current_user, v_dono;
    return;
  end if;
  begin
  execute $sql$create or replace function public.loggi_travar_parcial_sem_autorizacao(_entrega_id uuid) RETURNS void STABLE SECURITY DEFINER SET search_path TO '''' as $c$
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
$c$ language plpgsql$sql$;
  execute $sql$create or replace function public.loggi_conferir_envio_parcial(_entrega_id uuid) RETURNS jsonb STABLE SECURITY DEFINER SET search_path TO '''' as $c$
declare
  v_pedido text;
  v_item record;
  v_total integer;
  v_ja_saiu integer;
  v_autorizado integer;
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
    select i.champions_item_id, sum(i.quantidade)::integer as quantidade
      from public.entrega_itens i
     where i.entrega_id = _entrega_id
     group by i.champions_item_id
  loop
    v_tem_item := true;

    select coalesce(sum(t.quantidade), 0)::integer into v_total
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
    select coalesce(sum(x.quantidade), 0)::integer into v_ja_saiu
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
           )), 0)::integer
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
             t.quantidade::integer as total,
             coalesce((select sum(x.quantidade)::integer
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
      if coalesce(v_pend.ja_todos, 0) + coalesce((select sum(i.quantidade)::integer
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
$c$ language plpgsql$sql$;
  execute $sql$create or replace function public.loggi_guardar_envio_parcial(p_evento_id uuid) returns boolean security definer set search_path = '''' as $c$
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
$c$ language plpgsql$sql$;
  execute $sql$create or replace function public.loggi_guardar_pedido_formalizado(p_evento_id uuid) RETURNS boolean SECURITY DEFINER SET search_path TO '''' as $c$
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
$c$ language plpgsql$sql$;
  execute $sql$create or replace function public.eventos_loggi_entrega() RETURNS trigger SECURITY DEFINER SET search_path TO '''' as $c$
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
  if v_tipo = 'pedido.despachado' then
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
        'entregue_em', new.data_entrega_efetiva)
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
$c$ language plpgsql$sql$;
  execute $sql$create or replace function public.loggi_cancelar_envio_parcial(p_evento_id uuid) returns boolean security definer set search_path = '''' as $c$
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
$c$ language plpgsql$sql$;
  -- processar_inbox nao e trocada pela 080000 e a conta que roda o desfazer
  -- pode nao ter privilegio na proxima que ela chama; o binario do servidor
  -- apenas a analisa (sem executar) e falha se a funcao citada nao existir.
  execute $sql$create or replace function public.loggi_processar_inbox(p_evento_id uuid) RETURNS boolean SECURITY DEFINER SET search_path TO '''' as $c$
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
$c$ language plpgsql$sql$;

  exception when insufficient_privilege then
    raise notice 'e382 rollback: sem privilegio para recriar as funcoes como %; nada a recriar', current_user;
    return;
  end;

  revoke all on function public.loggi_conferir_envio_parcial(uuid) from public, anon;
  grant execute on function public.loggi_conferir_envio_parcial(uuid) to authenticated, service_role;
  revoke all on function public.loggi_travar_parcial_sem_autorizacao(uuid) from public, anon;
  grant execute on function public.loggi_travar_parcial_sem_autorizacao(uuid) to authenticated, service_role;
  revoke all on function public.loggi_guardar_envio_parcial(uuid) from public, anon, authenticated;
  grant execute on function public.loggi_guardar_envio_parcial(uuid) to service_role;
  revoke all on function public.loggi_guardar_pedido_formalizado(uuid) from public, anon;
  grant execute on function public.loggi_guardar_pedido_formalizado(uuid) to authenticated, service_role;

  drop trigger if exists tr_eventos_loggi_entrega on public.entregas;
  create trigger tr_eventos_loggi_entrega after insert or update of status, champions_pedido_id, data_entrega_efetiva on public.entregas for each row execute function public.eventos_loggi_entrega();
  -- O texto de origem dizia SET search_path TO '' (vazio), nao a string com
  -- aspas simples; o corpo ja foi recriado, a configuracao se acerta aqui.
  execute $sql$alter function public.eventos_loggi_entrega() set search_path to ''$sql$;
  execute $sql$alter function public.loggi_cancelar_envio_parcial(uuid) set search_path to ''$sql$;
  execute $sql$alter function public.loggi_conferir_envio_parcial(uuid) set search_path to ''$sql$;
  execute $sql$alter function public.loggi_guardar_envio_parcial(uuid) set search_path to ''$sql$;
  execute $sql$alter function public.loggi_guardar_pedido_formalizado(uuid) set search_path to ''$sql$;
  execute $sql$alter function public.loggi_processar_inbox(uuid) set search_path to ''$sql$;
  execute $sql$alter function public.loggi_travar_parcial_sem_autorizacao(uuid) set search_path to ''$sql$;
end;
$e382$;

commit;
