-- Rollback de 20261229180000: a entrega do evento volta a nascer sem cubagem.
--
-- Volta ao estado anterior exato: `loggi_criar_entrega_do_pedido` volta a ser a
-- versao de 20261218130000 (sem `dimensoes` nem `peso_cubado_kg`) e as duas
-- funcoes de calculo somem. As COLUNAS ficam: elas nasceram na 20261207210000 e
-- o rollback delas e o daquela migration.
--
-- O corpo abaixo e o da 20261218130000, caractere por caractere na parte que
-- importa (`p_evento_id`, os 15 campos lidos e o `coalesce` do caminho repetido).
-- Um pedido aprovado que chegar depois deste rollback simplesmente nasce com
-- `dimensoes` e `peso_cubado_kg` nulos, como antes ? nada quebra.

BEGIN;

CREATE OR REPLACE FUNCTION public.loggi_criar_entrega_do_pedido(p_evento_id uuid)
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

DROP FUNCTION IF EXISTS public.loggi_peso_cubado_kg(numeric, numeric, numeric, integer, numeric);
DROP FUNCTION IF EXISTS public.loggi_fator_cubagem_rodoviario();

COMMIT;