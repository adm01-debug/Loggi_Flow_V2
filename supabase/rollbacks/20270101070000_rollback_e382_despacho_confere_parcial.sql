-- Desfazer de 20270101070000_e382_despacho_confere_parcial.sql.
--
-- Devolve os dois momentos de despacho ao que eram antes da correcao: o gatilho
-- de status (eventos_loggi_entrega) sem a trava e o tratador sem
-- pedido.formalizado, pedido.alterado e as duas decisoes de envio parcial.
-- Recusa enquanto houver total de pedido ou autorizacao guardados: sao a prova
-- de que o pedido foi combinado com o Coordenador Comercial.

begin;

do $guarda$
begin
  if to_regclass('public.pedido_itens') is not null then
    if exists (select 1 from public.pedido_itens) then
      raise exception 'E382: ha total de pedido guardado (pedido_itens); nao desfaco com dado dentro';
    end if;
  end if;
  if to_regclass('public.envio_parcial_autorizacoes') is not null then
    if exists (select 1 from public.envio_parcial_autorizacoes) then
      raise exception 'E382: ha autorizacao de envio parcial guardada; nao desfaco com dado dentro';
    end if;
  end if;
end
$guarda$;

-- 1. O gatilho de status volta a publicar sem conferir o parcial.
create or replace function public.eventos_loggi_entrega()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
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
  );

  insert into public.outbox (tipo, chave_unica, dados)
  values (v_tipo, v_chave, v_dados)
  on conflict (chave_unica) do nothing;

  return new;
end;
$function$;

-- 2. O tratador volta ao que era antes da correcao.
create or replace function public.loggi_processar_inbox(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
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
    elsif v_tipo like 'pedido.decisao_tomada%' then
      v_ok := public.loggi_guardar_envio_parcial(p_evento_id);
    elsif v_tipo like 'pedido.cancelado%' then
      v_ok := public.loggi_cancelar_envio_parcial(p_evento_id);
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
$function$;

-- 3. A conferencia no despacho do operador volta a so gravar a data.
create or replace function public.loggi_confirmar_despacho(p_entrega_id uuid, p_limite date, p_motivo text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_sugerido date;
begin
  select e.despacho_limite_sugerido into v_sugerido from public.entregas e where e.id = p_entrega_id;
  if not found then
    raise exception 'entrega_inexistente: %', p_entrega_id using errcode = 'P0002';
  end if;

  update public.entregas
     set despacho_limite = p_limite,
         despacho_limite_motivo = case when p_limite is distinct from v_sugerido then p_motivo end,
         despacho_limite_confirmado_em = now()
   where id = p_entrega_id;

  return jsonb_build_object('entrega_id', p_entrega_id, 'limite', p_limite);
end;
$function$;

revoke all on function public.loggi_confirmar_despacho(uuid, date, text) from public, anon;
grant execute on function public.loggi_confirmar_despacho(uuid, date, text) to authenticated, service_role;

-- 4. As funcoes e a coluna que a correcao trouxe.
drop function if exists public.loggi_guardar_pedido_formalizado(uuid);
drop function if exists public.loggi_travar_parcial_sem_autorizacao(uuid);
drop function if exists public.loggi_conferir_envio_parcial(uuid);

alter table public.envio_parcial_autorizacoes
  drop column if exists pedido_alterado_em;

-- 5. O total do pedido sai; a tabela fica vazia (a guarda acima exige isso).
drop policy if exists "E382 pedido_itens leitura com papel" on public.pedido_itens;
drop table if exists public.pedido_itens;

commit;
