-- E382 (correcao): a conferencia do envio parcial muda de lugar.
--
-- O ensaio em banco descartavel reprovou a versao primeira (20270101060000):
-- ela conferia ao gravar o item, disparava em todo item e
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
-- Depende de 20270101070000 (autorizacoes e o tratador de pedido.decisao_tomada).
begin;

-- 1. O gatilho que conferia ao gravar item sai: ele recusava tambem o pedido
-- completo, porque ainda nao compara com o total. O cascade leva o gatilho
-- de 20270101070000 junto.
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

-- SECURITY DEFINER justificado (ADR 0014): gatilho em entregas chama loggi_travar_parcial_sem_autorizacao
-- no despacho; o papel de quem escreve pode nao ter leitura das tabelas do pedido.
--
-- CORPO DO AR (pg_get_functiondef, 20261228210000 + 20261215132000) com UMA mudanca:
-- antes de v_itens/motivo/publicacao, quando o status e 'despachado', chama
-- loggi_travar_parcial_sem_autorizacao(new.id) e so segue se ela devolver (a
-- parcial sem autorizacao levanta 42501 e aborta o UPDATE). Todo o resto -
-- v_motivo, outbox, loggi_registrar_falha, entrega_total, itens, transportadora,
-- despachado_em/entregue_em, nf_remessa, rastreio, comprovante_url, recebido_por
-- e o eventos_publicar com excecao - e o do ar, sem corte.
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
$function$;

-- O gatilho de publicacao e recriado igual ao do ar (20261228210000:116-119):
-- em base que nasce do zero ele nao existe, e sem ele nem a publicacao nem a
-- trava de despacho rodam. Em producao e idempotente (drop + create).
drop trigger if exists tr_eventos_loggi_entrega on public.entregas;
create trigger tr_eventos_loggi_entrega
  after insert or update of status, champions_pedido_id, data_entrega_efetiva on public.entregas
  for each row execute function public.eventos_loggi_entrega();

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
    -- zerar por item: sem isto o autorizado de um item vaza para o proximo
    -- (a consulta de soma sem linha devolve null e o valor da volta anterior
    -- ficaria valendo), e o item sem autorizacao passaria.
    v_total      := 0;
    v_ja_saiu    := 0;
    v_autorizado := 0;

    -- Quantidade e inteira (contrato): fracao na remessa e recusada com
    -- motivo proprio, em vez de arredondar a conta.
    if v_item.quantidade <> trunc(v_item.quantidade) then
      v_falta := v_falta || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'fracionado', to_char(v_item.quantidade, 'FM999999999999999990.##########'));
      continue;
    end if;

    -- Item que o pedido nao tem (item trocado, id de outro pedido) nao tem
    -- total para comparar: e recusa propria. Se ele entrasse como "ja saiu",
    -- o total ficaria coberto na conta de pendencia e a remessa passaria.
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

    -- ja saiu conta so o que pertence ao pedido: item de outro pedido nunca
    -- desconta do total deste.
    select coalesce(sum(x.quantidade), 0) into v_ja_saiu
      from public.entrega_itens x
      join public.entregas e on e.id = x.entrega_id
     where e.champions_pedido_id = v_pedido
       and x.champions_item_id = v_item.champions_item_id
       and e.id <> _entrega_id
       and e.deleted_at is null
       and e.status in ('despachado', 'em_transito', 'saiu_entrega', 'entregue');

    if v_ja_saiu + v_item.quantidade > v_total then
      -- Passou do total: e sempre parcial (o total do pedido nao permite).
      -- A autorizacao cobre no maximo o total; o excedente precisa de
      -- autorizacao alem dele, que nunca existe.
      v_parcial := true;
      v_falta := v_falta || jsonb_build_object(
        'champions_item_id', v_item.champions_item_id,
        'falta_autorizar', (v_ja_saiu + v_item.quantidade - v_total)::text);
      continue;
    end if;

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
    v_autorizado := least(coalesce(v_autorizado, 0), v_total);

    -- O autorizado vale o menor entre o autorizado e o total atual
    -- (pedido.alterado reduz o total: o que passou do total nao vale).
    v_autorizado := least(v_autorizado, v_total);

    if v_ja_saiu + v_item.quantidade < v_total then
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
      if coalesce((select sum(i.quantidade)
                     from public.entrega_itens i
                    where i.entrega_id = _entrega_id
                      and i.champions_item_id = v_pend.champions_item_id), 0) < v_pend.total
         and coalesce(v_pend.ja_todos, 0) < v_pend.total then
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

-- SECURITY DEFINER justificado (ADR 0014): despacha evento_inbox para os tratadores do pedido,
-- tabelas fechadas para anon/authenticated; so service_role chama.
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

-- -----------------------------------------------------------------------------
-- 5. Trava por pedido antes de conferir (advisory lock).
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

do $confirma$
begin
  -- Em banco que ja tem a funcao (producao) ajusta o acesso; em banco que nao
  -- tem, nao quebra a migration.
  if to_regprocedure('public.loggi_confirmar_despacho(uuid,date,text)') is not null then
    execute $c$comment on function public.loggi_confirmar_despacho(uuid, date, text) is 'Confirma ou ajusta o despacho-limite da entrega (operador). Grava o motivo-codigo quando o ajuste difere do sugerido; o gatilho publica despacho.data_confirmada. Desde a E382 recusa (42501) remessa parcial sem autorizacao.'$c$;
    revoke all on function public.loggi_confirmar_despacho(uuid, date, text) from public, anon;
    grant execute on function public.loggi_confirmar_despacho(uuid, date, text) to authenticated, service_role;
  end if;
end
$confirma$;

comment on function public.loggi_guardar_pedido_formalizado(uuid) is
  'E382: grava o total de cada item do pedido (pedido.formalizado v2). Roda dentro de loggi_processar_inbox.';
revoke all on function public.loggi_guardar_pedido_formalizado(uuid) from public, anon;
grant execute on function public.loggi_guardar_pedido_formalizado(uuid) to service_role;

revoke all on function public.loggi_processar_inbox(uuid) from public, anon, authenticated;
grant execute on function public.loggi_processar_inbox(uuid) to service_role;

commit;
