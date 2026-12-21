-- Entrada de entregas e coletas pelo barramento (ficha 05-12).
--
-- Ate aqui entrega e coleta nasciam so por cadastro manual (`src/pages/
-- Envios.tsx` e o dialogo de coleta). Quem sabe que o pedido foi aprovado
-- (Champions) e que a compra foi emitida (Supply) nao tinham como avisar o
-- Loggi, e `pedido.despachado`/`pedido.entregue` nunca saiam em pedido novo
-- porque faltava `champions_pedido_id` e, no mesmo motivo, `coleta.realizada`
-- nunca saia por falta de `supply_pedido_compra_id`.
--
-- O barramento ja existia (`eventos-inbox`, `loggi_processar_inbox`) e o
-- despachante so tinha os ramos de resposta (nf.autorizada, romaneio.pronto,
-- pedido.prazo_iniciado, compra.coleta_autorizada). Esta migration acrescenta
-- os dois ramos de ENTRADA, preservando todos os anteriores:
--
--   pedido.aprovado@1     -> cria/atualiza a entrega (champions_pedido_id)
--   compra.emitida@1/@2   -> cria a coleta (supply_pedido_compra_id)
--
-- Regras que a migration garante:
--   1. Idempotencia por chave natural: `champions_pedido_id` por remessa na
--      entrega e `supply_pedido_compra_id` na coleta. Evento repetido nao
--      duplica e nao sobrescreve o que a operacao ja preencheu.
--   2. Nao adivinha: sem nome do cliente/fornecedor nao ha cadastro para criar
--      (endereco_entrega e NOT NULL), entao registra o motivo em
--      evento_publicacao_falha e deixa a linha SEM processado_em, para
--      `loggi_reprocessar_inbox()` tentar de novo depois do cadastro.
--   3. Cadastro mestre continua sendo o do Loggi: cliente e fornecedor sao
--      procurados por CNPJ e, quando nao existem, criados com o que o evento
--      trouxe. Evento seguinte enriquece o que estiver vazio, nunca sobrescreve.
--   4. Nada de status de saida: a entrega nasce em `aguardando_producao` e a
--      coleta em `aguardando_liberacao`, como no cadastro manual.
--
-- Idempotente: pode rodar de novo sem efeito.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Cliente pelo evento: acha por CNPJ, cria se nao existir, enriquece o vazio.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado: roda no recebimento do evento (service_role, sem
-- sessao de usuario) e precisa ler/escrever clientes, que o usuario comum so
-- escreve por fluxo proprio com RLS. search_path vazio; EXECUTE revogado de
-- public/anon/authenticated no fim do arquivo e dado so a service_role.
create or replace function public.loggi_cliente_do_evento(
  p_nome text,
  p_cnpj text,
  p_endereco text,
  p_cidade text,
  p_estado text,
  p_cep text,
  p_contato_nome text,
  p_contato_telefone text,
  p_contato_email text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_cnpj  text := nullif(regexp_replace(coalesce(p_cnpj, ''), '\D', '', 'g'), '');
begin
  if v_cnpj is not null then
    select c.id into v_id
      from public.clientes c
     where c.deleted_at is null
       and regexp_replace(coalesce(c.cnpj, ''), '\D', '', 'g') = v_cnpj
     limit 1;
  end if;

  if v_id is null and nullif(btrim(coalesce(p_nome, '')), '') is not null then
    select c.id into v_id
      from public.clientes c
     where c.deleted_at is null
       and v_cnpj is null
       and lower(btrim(c.razao_social)) = lower(btrim(p_nome))
     order by c.created_at
     limit 1;
  end if;

  if v_id is not null then
    update public.clientes
       set cnpj             = coalesce(nullif(cnpj, ''), v_cnpj),
           endereco_completo = coalesce(nullif(endereco_completo, ''), nullif(btrim(p_endereco), '')),
           cidade            = coalesce(nullif(cidade, ''), nullif(btrim(p_cidade), '')),
           estado            = coalesce(nullif(estado, ''), nullif(upper(btrim(p_estado)), '')),
           cep               = coalesce(nullif(cep, ''), nullif(btrim(p_cep), '')),
           contato_nome      = coalesce(nullif(contato_nome, ''), nullif(btrim(p_contato_nome), '')),
           contato_telefone  = coalesce(nullif(contato_telefone, ''), nullif(btrim(p_contato_telefone), '')),
           contato_email     = coalesce(nullif(contato_email, ''), nullif(btrim(p_contato_email), ''))
     where id = v_id;
    return v_id;
  end if;

  insert into public.clientes (razao_social, cnpj, endereco_completo, cidade, estado, cep,
                               contato_nome, contato_telefone, contato_email)
  values (btrim(p_nome), v_cnpj, coalesce(nullif(btrim(p_endereco), ''), '-'),
          nullif(btrim(p_cidade), ''), nullif(upper(btrim(p_estado)), ''), nullif(btrim(p_cep), ''),
          nullif(btrim(p_contato_nome), ''), nullif(btrim(p_contato_telefone), ''),
          nullif(btrim(p_contato_email), ''))
  returning id into v_id;

  return v_id;
end;
$$;
comment on function public.loggi_cliente_do_evento(text, text, text, text, text, text, text, text, text) is
  'Acha o cliente por CNPJ (ou razao social quando nao ha CNPJ), cria se nao existir e completa os campos vazios com o que o evento trouxe.';

-- -----------------------------------------------------------------------------
-- 2. Fornecedor pelo evento (a coleta sai do fornecedor, nao do cliente).
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado: roda no recebimento do evento (service_role, sem
-- sessao de usuario) e precisa ler/escrever fornecedores, que o usuario comum so
-- escreve por fluxo proprio com RLS. search_path vazio; EXECUTE revogado de
-- public/anon/authenticated no fim do arquivo e dado so a service_role.
create or replace function public.loggi_fornecedor_do_evento(
  p_nome text,
  p_cnpj text,
  p_endereco text,
  p_cidade text,
  p_estado text,
  p_cep text,
  p_contato_nome text,
  p_contato_telefone text,
  p_contato_email text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_cnpj  text := nullif(regexp_replace(coalesce(p_cnpj, ''), '\D', '', 'g'), '');
begin
  if v_cnpj is not null then
    select f.id into v_id
      from public.fornecedores f
     where f.deleted_at is null
       and regexp_replace(coalesce(f.cnpj, ''), '\D', '', 'g') = v_cnpj
     limit 1;
  end if;

  if v_id is null and nullif(btrim(coalesce(p_nome, '')), '') is not null then
    select f.id into v_id
      from public.fornecedores f
     where f.deleted_at is null
       and v_cnpj is null
       and lower(btrim(f.razao_social)) = lower(btrim(p_nome))
     order by f.created_at
     limit 1;
  end if;

  if v_id is not null then
    update public.fornecedores
       set cnpj             = coalesce(nullif(cnpj, ''), v_cnpj),
           endereco_completo = coalesce(nullif(endereco_completo, ''), nullif(btrim(p_endereco), '')),
           cidade            = coalesce(nullif(cidade, ''), nullif(btrim(p_cidade), '')),
           estado            = coalesce(nullif(estado, ''), nullif(upper(btrim(p_estado)), '')),
           cep               = coalesce(nullif(cep, ''), nullif(btrim(p_cep), '')),
           contato_nome      = coalesce(nullif(contato_nome, ''), nullif(btrim(p_contato_nome), '')),
           contato_telefone  = coalesce(nullif(contato_telefone, ''), nullif(btrim(p_contato_telefone), '')),
           contato_email     = coalesce(nullif(contato_email, ''), nullif(btrim(p_contato_email), ''))
     where id = v_id;
    return v_id;
  end if;

  insert into public.fornecedores (razao_social, cnpj, endereco_completo, cidade, estado, cep,
                                   contato_nome, contato_telefone, contato_email)
  values (btrim(p_nome), v_cnpj, coalesce(nullif(btrim(p_endereco), ''), '-'),
          nullif(btrim(p_cidade), ''), nullif(upper(btrim(p_estado)), ''), nullif(btrim(p_cep), ''),
          nullif(btrim(p_contato_nome), ''), nullif(btrim(p_contato_telefone), ''),
          nullif(btrim(p_contato_email), ''))
  returning id into v_id;

  return v_id;
end;
$$;
comment on function public.loggi_fornecedor_do_evento(text, text, text, text, text, text, text, text, text) is
  'Acha o fornecedor por CNPJ (ou razao social quando nao ha CNPJ), cria se nao existir e completa os campos vazios com o que o evento trouxe.';

-- -----------------------------------------------------------------------------
-- 3. Consumidor de pedido.aprovado@1 -> entrega.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado: chamado pelo despachante no recebimento do
-- evento (service_role, sem sessao de usuario) e precisa ler evento_inbox e
-- escrever entregas/clientes, que o usuario comum so escreve por fluxo proprio
-- com RLS. search_path vazio; EXECUTE revogado de public/anon/authenticated no
-- fim do arquivo e dado so a service_role.
create or replace function public.loggi_criar_entrega_do_pedido(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido     text;
  v_remessa    text;
  v_nome       text;
  v_cnpj       text;
  v_endereco   text;
  v_cidade     text;
  v_estado     text;
  v_cep        text;
  v_contato    text;
  v_telefone   text;
  v_email      text;
  v_peso       numeric;
  v_volumes    integer;
  v_valor      numeric;
  v_nf         text;
  v_cliente    uuid;
  v_existe     uuid;
begin
  select nullif(btrim(i.ids->>'champions_pedido_id'), ''),
         coalesce(nullif(btrim(i.ids->>'champions_remessa_id'), ''),
                  nullif(btrim(i.dados->>'remessa'), ''), '1'),
         nullif(btrim(coalesce(i.dados->>'cliente_nome', i.dados->>'cliente')), ''),
         nullif(btrim(i.dados->>'cliente_cnpj'), ''),
         nullif(btrim(i.dados->>'endereco_entrega'), ''),
         nullif(btrim(i.dados->>'cidade'), ''),
         nullif(btrim(i.dados->>'estado'), ''),
         nullif(btrim(i.dados->>'cep'), ''),
         nullif(btrim(i.dados->>'contato_nome'), ''),
         nullif(btrim(i.dados->>'contato_telefone'), ''),
         nullif(btrim(i.dados->>'contato_email'), ''),
         nullif(btrim(i.dados->>'peso_kg'), '')::numeric,
         nullif(btrim(i.dados->>'volumes'), '')::integer,
         nullif(btrim(i.dados->>'valor_nf'), '')::numeric,
         nullif(btrim(i.dados->>'nf_numero'), '')
    into v_pedido, v_remessa, v_nome, v_cnpj, v_endereco, v_cidade, v_estado, v_cep,
         v_contato, v_telefone, v_email, v_peso, v_volumes, v_valor, v_nf
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  if v_pedido is null then
    perform public.loggi_registrar_falha('pedido.aprovado', p_evento_id::text, 'sem_champions_pedido_id');
    return false;
  end if;

  -- Ja existe (evento repetido ou aprovacao apos despacho): so completa o vazio.
  select e.id into v_existe
    from public.entregas e
   where e.deleted_at is null
     and e.champions_pedido_id = v_pedido
   order by e.created_at
   limit 1;

  if v_existe is not null then
    update public.entregas
       set nf_remessa    = coalesce(nf_remessa, v_nf),
           peso_kg       = coalesce(peso_kg, v_peso),
           volumes       = coalesce(volumes, v_volumes),
           valor_nf      = coalesce(valor_nf, v_valor),
           cnpj_destinatario = coalesce(cnpj_destinatario, v_cnpj)
     where id = v_existe;
    return true;
  end if;

  if v_endereco is null and v_nome is null then
    perform public.loggi_registrar_falha('pedido.aprovado', v_pedido, 'sem_destino_no_evento');
    return false;
  end if;

  v_cliente := public.loggi_cliente_do_evento(v_nome, v_cnpj, v_endereco, v_cidade, v_estado,
                                              v_cep, v_contato, v_telefone, v_email);

  insert into public.entregas (
    champions_pedido_id, cliente_id, cnpj_destinatario, endereco_entrega, contato_cliente,
    peso_kg, volumes, valor_nf, nf_remessa, status, observacoes
  ) values (
    v_pedido, v_cliente, v_cnpj,
    coalesce(v_endereco, (select c.endereco_completo from public.clientes c where c.id = v_cliente)),
    nullif(concat_ws(' - ', v_contato, v_telefone), ''),
    v_peso, v_volumes, v_valor, v_nf, 'aguardando_producao',
    'criada pelo evento pedido.aprovado'
  );

  return true;
end;
$$;
comment on function public.loggi_criar_entrega_do_pedido(uuid) is
  'Consome pedido.aprovado@1: cria a entrega com champions_pedido_id, cliente (acha/cria por CNPJ) e destino. Evento repetido apenas completa campos vazios.';

-- -----------------------------------------------------------------------------
-- 4. Consumidor de compra.emitida@1/@2 -> coleta.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado: chamado pelo despachante no recebimento do
-- evento (service_role, sem sessao de usuario) e precisa ler evento_inbox e
-- escrever coletas/fornecedores, que o usuario comum so escreve por fluxo
-- proprio com RLS. search_path vazio; EXECUTE revogado de
-- public/anon/authenticated no fim do arquivo e dado so a service_role.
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
         nullif(btrim(i.dados->>'observacoes'), '')
    into v_compra, v_supply, v_nome, v_cnpj, v_endereco, v_cidade, v_estado, v_cep,
         v_contato, v_telefone, v_peso, v_volumes, v_obs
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
    update public.coletas
       set supply_pedido_compra_id = coalesce(supply_pedido_compra_id, v_supply),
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
    fornecedor_id, supply_pedido_compra_id, protocolo_cotacao, endereco_coleta,
    contato_coleta, peso_estimado_kg, qtd_volumes, tipo_coleta, status, observacoes
  ) values (
    v_forn, v_supply, v_compra,
    coalesce(v_endereco, (select f.endereco_completo from public.fornecedores f where f.id = v_forn)),
    nullif(concat_ws(' - ', v_contato, v_telefone), ''),
    v_peso, v_volumes, 'transportadora', 'aguardando_liberacao',
    coalesce(v_obs, 'criada pelo evento compra.emitida')
  );

  return true;
end;
$$;
comment on function public.loggi_criar_coleta_da_compra(uuid) is
  'Consome compra.emitida@1/@2: cria a coleta com supply_pedido_compra_id e fornecedor (acha/cria por CNPJ). Evento repetido apenas completa campos vazios.';

-- -----------------------------------------------------------------------------
-- 5. Despachante: dois ramos novos, na mesma copia fiel da funcao ao vivo.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado: mantido como ja estava na funcao ao vivo — o
-- despachante roda no recebimento do evento (service_role, sem sessao de usuario)
-- e precisa escrever em evento_inbox e nas tabelas de destino, que o usuario comum
-- so escreve por fluxo proprio com RLS. search_path vazio. Esta migration nao muda
-- o nivel de privilegio: so acrescenta dois ramos do if.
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
    update public.evento_inbox set processado_em = now() where evento_id = p_evento_id;
  end if;
  return v_ok;
end;
$$;
comment on function public.loggi_processar_inbox(uuid) is
  'Despacha um evento da malha para o consumidor certo: nf.autorizada, romaneio.pronto, pedido.prazo_iniciado, compra.coleta_autorizada, pedido.aprovado (cria entrega) e compra.emitida (cria coleta). Marca processado_em so quando consumiu.';

-- Reafirma a superficie: o despachante e os dois consumidores novos ficam com
-- service_role; o usuario logado nao chama nada disso direto.
revoke all on function public.loggi_cliente_do_evento(text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.loggi_fornecedor_do_evento(text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.loggi_criar_entrega_do_pedido(uuid) from public, anon, authenticated;
revoke all on function public.loggi_criar_coleta_da_compra(uuid) from public, anon, authenticated;
grant execute on function public.loggi_cliente_do_evento(text, text, text, text, text, text, text, text, text) to service_role;
grant execute on function public.loggi_fornecedor_do_evento(text, text, text, text, text, text, text, text, text) to service_role;
grant execute on function public.loggi_criar_entrega_do_pedido(uuid) to service_role;
grant execute on function public.loggi_criar_coleta_da_compra(uuid) to service_role;

COMMIT;