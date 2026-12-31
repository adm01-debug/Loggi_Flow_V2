-- Desfazer de 20270101070000_e382_despacho_confere_parcial.sql.
--
-- Devolve o gatilho de status e o tratador exatamente como estavam na producao
-- antes da correcao, desfaz a coluna nova em envio_parcial_autorizacoes e retira
-- as funcoes e a tabela que a correcao criou.
--
-- Recusa enquanto houver total de pedido ou autorizacao guardados: sao a prova
-- de que o pedido foi combinado com o Coordenador Comercial.

\set ON_ERROR_STOP on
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

-- 3. A conferencia no despacho do operador volta a so gravar a data
--    (definicao de 20261215160000).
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

  update public.entregas
     set despacho_limite              = p_despacho_limite,
         despacho_limite_motivo       = nullif(btrim(coalesce(p_motivo_codigo, '')), ''),
         despacho_limite_confirmado_em = now(),
         updated_at                   = now()
   where id = v_entrega;

  return true;
end;
$$;

do $acesso$
begin
  if to_regprocedure('public.loggi_confirmar_despacho(uuid,date,text)') is not null then
    revoke all on function public.loggi_confirmar_despacho(uuid, date, text) from public, anon;
    grant execute on function public.loggi_confirmar_despacho(uuid, date, text) to authenticated, service_role;
  end if;
end
$acesso$;
-- 4. As funcoes que a correcao criou / trocaram de assinatura.
drop function if exists public.loggi_guardar_pedido_formalizado(uuid);
drop function if exists public.loggi_travar_parcial_sem_autorizacao(uuid);
-- A versao anterior de loggi_conferir_envio_parcial era um gatilho que a
-- 20270101070000 ja removeu; volta como funcao de conferencia da 060000.
drop function if exists public.loggi_conferir_envio_parcial(uuid);
alter table public.envio_parcial_autorizacoes drop column if exists pedido_alterado_em;
drop policy if exists "E382 pedido_itens leitura com papel" on public.pedido_itens;
drop table if exists public.pedido_itens;
commit;
