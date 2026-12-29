CREATE OR REPLACE FUNCTION public.loggi_criar_coleta_da_compra(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
