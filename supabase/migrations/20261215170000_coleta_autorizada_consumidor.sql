-- Coleta liberada pelo Compras: o Loggi recebe compra.coleta_autorizada
-- (evento 18 da matriz, dono Promo_Supply_V2) e ja deixa a coleta planejada.
--
-- Sem consumidor, o aviso chegava em evento_inbox e era descartado: o Loggi so
-- descobria a coleta quando alguem digitava tudo de novo a mao.
--
-- loggi_processar_inbox passa a tratar compra.coleta_autorizada e cria (ou
-- atualiza) a demanda de coleta do fornecedor com o que o evento traz: data
-- disponivel, tipo (interna -> lalamove, externa -> transportadora), volumes e
-- peso. Nada e publicado de volta: a saida continua sendo coleta.realizada
-- (20261215132000). Idempotencia: uma coleta por OC pendente; reenvio atualiza.
-- =============================================================================

BEGIN;

-- SECURITY DEFINER justificado: o consumidor da malha roda no recebimento do
-- evento (service_role, sem sessao de usuario) e precisa INSERIR em coletas, que
-- o usuario comum so escreve por fluxo proprio com RLS; so cria/atualiza a coleta
-- da OC que o evento traz. search_path vazio.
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
  v_fornecedor  uuid;
  v_existente   uuid;
begin
  select i.tipo,
         nullif(btrim(i.ids->>'supply_pedido_compra_id'), ''),
         nullif(btrim(i.ids->>'singu_fornecedor_id'), '')::uuid,
         nullif(btrim(i.dados->>'autorizada_em'), '')::timestamptz,
         nullif(btrim(i.dados->>'disponivel_a_partir_de'), '')::date,
         nullif(btrim(i.dados->>'tipo_coleta'), ''),
         nullif(btrim(i.dados->>'volumes'), '')::integer,
         nullif(btrim(i.dados->>'peso_kg'), '')::numeric
    into v_tipo, v_oc, v_fornecedor, v_autorizada, v_disponivel, v_tipo_coleta, v_volumes, v_peso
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
   where c.payload->>'supply_pedido_compra_id' = v_oc
     and c.deleted_at is null
   order by c.created_at desc
   limit 1;

  if v_existente is not null then
    -- Ja existe coleta para esta OC: atualiza enquanto ela nao terminou; coleta
    -- concluida ou cancelada nao e reaberta por reenvio.
    update public.coletas c
       set data_prevista_coleta = coalesce(v_disponivel, c.data_prevista_coleta),
           tipo_coleta          = case when v_tipo_coleta is not null
                                       then (case when v_tipo_coleta = 'interna' then 'lalamove' else 'transportadora' end)::public.coleta_tipo
                                       else c.tipo_coleta end,
           peso_estimado_kg     = coalesce(v_peso, c.peso_estimado_kg),
           qtd_volumes          = coalesce(v_volumes, c.qtd_volumes),
           fornecedor_id        = coalesce(v_fornecedor, c.fornecedor_id),
           updated_at           = now()
     where c.id = v_existente
       and c.status in ('aguardando_liberacao', 'solicitada', 'em_transito');
    return true;
  end if;

  insert into public.coletas (
    numero_coleta, status, tipo_coleta, fornecedor_id, endereco_coleta,
    data_prevista_coleta, peso_estimado_kg, qtd_volumes, observacoes, payload
  ) values (
    'AUTO-' || substr(replace(v_oc, '-', ''), 1, 12),
    'solicitada',
    (case when v_tipo_coleta = 'interna' then 'lalamove' else 'transportadora' end)::public.coleta_tipo,
    v_fornecedor,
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

comment on function public.loggi_planejar_coleta_autorizada(uuid) is
  'Consumidor de compra.coleta_autorizada (evento 18, dono Supply): cria ou atualiza a coleta da OC com data disponivel, tipo, volumes e peso.';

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
    elsif v_tipo like 'pedido.prazo_iniciado%' then
      v_ok := public.loggi_aplicar_prazo_iniciado(p_evento_id);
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
    update public.evento_inbox set processado_em = now() where evento_id = p_evento_id;
  end if;
  return v_ok;
end;
$$;

comment on function public.loggi_processar_inbox(uuid) is
  'Entrada da malha no Loggi: nf.autorizada, romaneio.pronto, pedido.prazo_iniciado e compra.coleta_autorizada.';

COMMIT;