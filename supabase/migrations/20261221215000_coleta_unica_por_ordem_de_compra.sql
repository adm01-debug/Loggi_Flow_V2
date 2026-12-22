-- =============================================================================
-- Uma coleta por ordem de compra, com o id do fornecedor certo.
--
-- PROBLEMA (medido em 21/12/2026, codigo e producao; 0 coletas no banco):
--   1. `compra.emitida` (20261218130000) le a ordem de compra na variavel trocada:
--      o id do Supply vai para `protocolo_cotacao` e `supply_pedido_compra_id`
--      fica nulo.
--   2. `compra.coleta_autorizada` (20261215170000) procura a coleta em
--      `payload->>'supply_pedido_compra_id'`, nao acha e tenta criar outra. Toda
--      ordem de compra viraria duas coletas.
--   3. O mesmo consumidor grava `ids.singu_fornecedor_id` (cadastro do Singu) em
--      `coletas.fornecedor_id`, que e FK de `fornecedores` do Loggi. A FK recusa,
--      vira `vinculo_falhou` e a coleta liberada nao nasce.
--   4. A coleta criada por ele nao preenche `supply_pedido_compra_id`, entao
--      `coleta.realizada` nunca sairia (`sem_pedido_de_compra_do_supply`).
--   5. `coleta.realizada` publica o id local do fornecedor como se fosse o do Singu.
--
-- O QUE MUDA
--   * `compra.emitida` grava a ordem na coluna certa.
--   * `coletas.singu_fornecedor_id` guarda o id do Singu; `fornecedor_id` continua
--     sendo o cadastro do Loggi.
--   * Os dois consumidores acham a mesma coleta pela ordem de compra, em qualquer
--     ordem de chegada. A liberacao move a coleta de `aguardando_liberacao` para
--     `solicitada` (regra P25: o comprador libera, a Logistica planeja).
--   * `coleta.realizada` publica `singu_fornecedor_id` da coluna nova; sem ele o
--     campo, opcional no contrato, nao vai.
--
-- RLS: nenhuma policy muda; coluna nova em tabela que ja tem RLS.
-- PRE-REQUISITO: 20261218130000 aplicada (o arquivo para se ela faltar).
-- Idempotente. Reversao: supabase/rollbacks/20261221215000_rollback_coleta_unica_por_ordem_de_compra.sql
-- =============================================================================

BEGIN;

do $pre$
begin
  if to_regprocedure('public.loggi_criar_coleta_da_compra(uuid)') is null then
    raise exception 'aplique antes 20261218130000_entrada_entregas_coletas.sql';
  end if;
end $pre$;

alter table public.coletas add column if not exists singu_fornecedor_id text;
comment on column public.coletas.singu_fornecedor_id is
  'Fornecedor no Singu (id universal ids.singu_fornecedor_id). Nao e o cadastro local: esse e fornecedor_id.';

-- SECURITY DEFINER justificado: roda no recebimento do evento (service_role), sem sessao de usuario; nivel de privilegio igual ao da
-- versao anterior. search_path vazio.
create or replace function public.loggi_criar_coleta_da_compra(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_compra     text;
  v_supply     text;
  v_nome       text;
  v_cnpj       text;
  v_endereco   text;
  v_cidade     text;
  v_estado     text;
  v_cep        text;
  v_contato    text;
  v_telefone   text;
  v_peso       numeric;
  v_volumes    integer;
  v_obs        text;
  v_forn       uuid;
  v_existe     uuid;
  v_singu      text;
begin
  select nullif(btrim(coalesce(i.ids->>'supply_pedido_compra_id', i.dados->>'supply_pedido_compra_id')), ''),
         nullif(btrim(coalesce(i.ids->>'compra_id', i.dados->>'compra_id')), ''),
         nullif(btrim(coalesce(i.dados->>'fornecedor_nome', i.dados->>'fornecedor')), ''),
         nullif(btrim(i.dados->>'fornecedor_cnpj'), ''),
         nullif(btrim(i.dados->>'endereco_coleta'), ''),
         nullif(btrim(i.dados->>'cidade'), ''),
         nullif(btrim(i.dados->>'estado'), ''),
         nullif(btrim(i.dados->>'cep'), ''),
         nullif(btrim(i.dados->>'contato_nome'), ''),
         nullif(btrim(i.dados->>'contato_telefone'), ''),
         nullif(btrim(i.dados->>'peso_kg'), '')::numeric,
         nullif(btrim(i.dados->>'volumes'), '')::integer,
         nullif(btrim(i.dados->>'observacoes'), ''),
         nullif(btrim(i.ids->>'singu_fornecedor_id'), '')
    into v_supply, v_compra, v_nome, v_cnpj, v_endereco, v_cidade, v_estado, v_cep,
         v_contato, v_telefone, v_peso, v_volumes, v_obs, v_singu
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  if v_compra is null and v_supply is null then
    perform public.loggi_registrar_falha('compra.emitida', p_evento_id::text, 'sem_compra_id');
    return false;
  end if;

  select co.id into v_existe
    from public.coletas co
   where co.deleted_at is null
     and (
       (v_supply is not null and co.supply_pedido_compra_id = v_supply)
       or (v_compra is not null and co.protocolo_cotacao = v_compra)
     )
   order by co.created_at
   limit 1;

  if v_existe is not null then
    -- A liberacao pode ter chegado antes da compra: a coleta existe sem
    -- fornecedor nem endereco, e e' aqui que eles entram.
    if v_nome is not null then
      v_forn := public.loggi_fornecedor_do_evento(v_nome, v_cnpj, v_endereco, v_cidade, v_estado,
                                                  v_cep, v_contato, v_telefone, null);
    end if;
    update public.coletas
       set supply_pedido_compra_id = coalesce(supply_pedido_compra_id, v_supply),
           singu_fornecedor_id     = coalesce(singu_fornecedor_id, v_singu),
           fornecedor_id           = coalesce(fornecedor_id, v_forn),
           endereco_coleta         = case when endereco_coleta = 'A confirmar - fornecedor do Singu'
                                          then coalesce(v_endereco, endereco_coleta)
                                          else endereco_coleta end,
           contato_coleta          = coalesce(contato_coleta, nullif(concat_ws(' - ', v_contato, v_telefone), '')),
           peso_estimado_kg        = coalesce(peso_estimado_kg, v_peso),
           qtd_volumes             = coalesce(qtd_volumes, v_volumes)
     where id = v_existe;
    return true;
  end if;

  if v_nome is null and v_endereco is null then
    perform public.loggi_registrar_falha('compra.emitida', v_supply, 'sem_endereco_de_coleta');
    return false;
  end if;

  v_forn := public.loggi_fornecedor_do_evento(v_nome, v_cnpj, v_endereco, v_cidade, v_estado,
                                              v_cep, v_contato, v_telefone, null);

  insert into public.coletas (
    fornecedor_id, singu_fornecedor_id, supply_pedido_compra_id, protocolo_cotacao, endereco_coleta,
    contato_coleta, peso_estimado_kg, qtd_volumes, tipo_coleta, status, observacoes
  ) values (
    v_forn, v_singu, v_supply, v_compra,
    coalesce(v_endereco, (select f.endereco_completo from public.fornecedores f where f.id = v_forn)),
    nullif(concat_ws(' - ', v_contato, v_telefone), ''),
    v_peso, v_volumes, 'transportadora', 'aguardando_liberacao',
    coalesce(v_obs, 'criada pelo evento compra.emitida')
  );

  return true;
end;
$$;

-- SECURITY DEFINER justificado: roda no recebimento do evento (service_role), sem sessao de usuario; nivel de privilegio igual ao da
-- versao anterior. search_path vazio.
create or replace function public.loggi_planejar_coleta_autorizada(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo        text;
  v_oc          text;
  v_autorizada  timestamptz;
  v_disponivel  date;
  v_tipo_coleta text;
  v_volumes     integer;
  v_peso        numeric;
  v_singu       text;
  v_existente   uuid;
begin
  select i.tipo,
         nullif(btrim(i.ids->>'supply_pedido_compra_id'), ''),
         nullif(btrim(i.ids->>'singu_fornecedor_id'), ''),
         nullif(btrim(i.dados->>'autorizada_em'), '')::timestamptz,
         nullif(btrim(i.dados->>'disponivel_a_partir_de'), '')::date,
         nullif(btrim(i.dados->>'tipo_coleta'), ''),
         nullif(btrim(i.dados->>'volumes'), '')::integer,
         nullif(btrim(i.dados->>'peso_kg'), '')::numeric
    into v_tipo, v_oc, v_singu, v_autorizada, v_disponivel, v_tipo_coleta, v_volumes, v_peso
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  if v_tipo is null or v_tipo not like 'compra.coleta_autorizada%' then
    return false;
  end if;

  -- O contrato exige a OC e o momento da autorizacao; sem a OC nao ha como
  -- reencontrar a coleta depois (o id do Supply e a chave).
  if v_oc is null or v_autorizada is null then
    perform public.loggi_registrar_falha(
      'compra.coleta_autorizada',
      p_evento_id::text,
      'evento_incompleto: falta supply_pedido_compra_id/autorizada_em');
    return false;
  end if;

  select c.id into v_existente
    from public.coletas c
   where (c.supply_pedido_compra_id = v_oc or c.payload->>'supply_pedido_compra_id' = v_oc)
     and c.deleted_at is null
   order by c.created_at desc
   limit 1;

  if v_existente is not null then
    -- Ja existe coleta para esta OC: atualiza enquanto ela nao terminou; coleta
    -- concluida ou cancelada nao e reaberta por reenvio.
    update public.coletas c
       set status               = case when c.status = 'aguardando_liberacao'
                                       then 'solicitada'::public.coleta_status else c.status end,
           supply_pedido_compra_id = coalesce(c.supply_pedido_compra_id, v_oc),
           data_prevista_coleta = coalesce(v_disponivel, c.data_prevista_coleta),
           tipo_coleta          = case when v_tipo_coleta is not null
                                       then (case when v_tipo_coleta = 'interna' then 'lalamove' else 'transportadora' end)::public.coleta_tipo
                                       else c.tipo_coleta end,
           peso_estimado_kg     = coalesce(v_peso, c.peso_estimado_kg),
           qtd_volumes          = coalesce(v_volumes, c.qtd_volumes),
           singu_fornecedor_id  = coalesce(c.singu_fornecedor_id, v_singu),
           updated_at           = now()
     where c.id = v_existente
       and c.status in ('aguardando_liberacao', 'solicitada', 'em_transito');
    return true;
  end if;

  insert into public.coletas (
    numero_coleta, status, tipo_coleta, supply_pedido_compra_id, singu_fornecedor_id, endereco_coleta,
    data_prevista_coleta, peso_estimado_kg, qtd_volumes, observacoes, payload
  ) values (
    'AUTO-' || substr(replace(v_oc, '-', ''), 1, 12),
    'solicitada',
    (case when v_tipo_coleta = 'interna' then 'lalamove' else 'transportadora' end)::public.coleta_tipo,
    v_oc,
    v_singu,
    -- O endereco e do cadastro do Singu, nao do evento: o operador completa no
    -- painel quando o fornecedor ainda nao tem endereco de coleta cadastrado.
    'A confirmar - fornecedor do Singu',
    v_disponivel,
    v_peso,
    v_volumes,
    'Coleta liberada pelo Compras (OC ' || v_oc || ') em ' || to_char(v_autorizada, 'DD/MM/YYYY') || '.',
    jsonb_build_object('supply_pedido_compra_id', v_oc, 'autorizada_em', v_autorizada)
  );

  return true;
end;
$$;

-- SECURITY DEFINER justificado: gatilho de coletas que publica na outbox, sem sessao de usuario; nivel de privilegio igual ao da
-- versao anterior. search_path vazio.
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
      ) || case when new.singu_fornecedor_id is not null
                then jsonb_build_object('singu_fornecedor_id', new.singu_fornecedor_id) else '{}'::jsonb end,
      v_chave,
      1
    );
  exception when others then
    perform public.loggi_registrar_falha('coleta.realizada', v_chave, 'publicacao_falhou: ' || sqlerrm);
  end;
  return new;
end;
$$;

revoke all on function public.loggi_criar_coleta_da_compra(uuid) from public, anon, authenticated;
revoke all on function public.loggi_planejar_coleta_autorizada(uuid) from public, anon, authenticated;
revoke all on function public.eventos_loggi_coleta() from public, anon, authenticated;
grant execute on function public.loggi_criar_coleta_da_compra(uuid) to service_role;
grant execute on function public.loggi_planejar_coleta_autorizada(uuid) to service_role;

COMMIT;
