-- Peso cubado da entrega que nasce pelo evento `pedido.aprovado` (ficha 05-12).
--
-- PROBLEMA MEDIDO (2026-12-29): `entregas.dimensoes` e `entregas.peso_cubado_kg`
-- existem desde a 20261207210000 (etapa 013), cujo proprio comentario manda a
-- aplicacao calcular a cubagem (etapa 046). Nenhum caminho gravava as duas:
--   * `loggi_criar_entrega_do_pedido` (20261218130000) lia `peso_kg` e nao lia
--     as medidas, entao a entrega nascia com `peso_cubado_kg` nulo;
--   * o cadastro manual (`src/pages/Envios.tsx`) nao tinha campo de medida nem
--     de peso, entao tambem nascia nulo.
-- Efeito de negocio: `pesoCobrado()` (`src/lib/custosFrete.ts`) cai no
-- `peso_kg` sempre que a cubagem falta. Caixa grande e leve passava a custar
-- como caixa pequena, e o indicador de frete por kg saia abaixo do real.
--
-- O QUE ESTA MIGRATION FAZ: quando o evento traz as tres medidas da embalagem
-- (`comprimento`, `largura` e `altura`, em cm) e o numero de volumes, calcula
-- `peso_cubado_kg = comprimento*largura*altura*volumes / 1e6 * fator` e grava
-- junto com `dimensoes` no formato documentado pela 20261207210000.
--
-- FATOR: 300 kg/m3, o rodoviario do setor e o default de `FATOR_CUBAGEM_RODOVIARIO`
-- (`src/lib/custosFrete.ts`). A etapa 015 preve o fator por modal em
-- `transportadoras`; enquanto a coluna nao existir, a constante e a mesma nos
-- dois lados para o numero da tela bater com o do banco.
--
-- O QUE NAO MUDA: nenhuma coluna nasce, e nenhum outro campo do evento passa a
-- ser lido. Sem as tres medidas o comportamento e exatamente o de antes (fica
-- nulo). No caminho de evento repetido a gravacao segue o padrao de
-- `coalesce`: completa o que esta vazio, nunca sobrescreve o que a operacao ja
-- corrigiu na mao.
--
-- Idempotente: `create or replace` da mesma assinatura.
-- Rollback: supabase/rollbacks/20261229180000_rollback_cubagem_entrega_do_evento.sql

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Fator de cubagem e peso cubado: uma regra so, usada pelo evento e por
--    qualquer chamador futuro. IMMUTABLE para poder entrar em indice/expressao.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.loggi_fator_cubagem_rodoviario()
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT 300::numeric;
$$;

COMMENT ON FUNCTION public.loggi_fator_cubagem_rodoviario() IS
  'Fator de cubagem rodoviario em kg/m3 (etapa 015/046). Mesmo default de FATOR_CUBAGEM_RODOVIARIO em src/lib/custosFrete.ts.';

CREATE OR REPLACE FUNCTION public.loggi_peso_cubado_kg(
  p_comprimento_cm numeric,
  p_largura_cm numeric,
  p_altura_cm numeric,
  p_volumes integer,
  p_fator numeric DEFAULT NULL
) RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_fator  numeric := coalesce(p_fator, public.loggi_fator_cubagem_rodoviario());
  v_metros numeric;
BEGIN
  -- Sem as tres medidas nao ha cubagem: devolve NULL para o chamador cair no
  -- peso real, nunca 0 (que faria o frete sair de graca).
  IF coalesce(p_comprimento_cm, 0) <= 0
     OR coalesce(p_largura_cm, 0) <= 0
     OR coalesce(p_altura_cm, 0) <= 0
     OR v_fator <= 0 THEN
    RETURN NULL;
  END IF;

  v_metros := (p_comprimento_cm * p_largura_cm * p_altura_cm
               * greatest(coalesce(p_volumes, 1), 1)) / 1000000;

  RETURN round(v_metros * v_fator, 2);
END;
$$;

COMMENT ON FUNCTION public.loggi_peso_cubado_kg(numeric, numeric, numeric, integer, numeric) IS
  'Peso cubado em kg: volume (m3) x fator. NULL quando falta medida, igual a pesoCubadoDaEmbalagem em src/lib/custosFrete.ts.';

-- -----------------------------------------------------------------------------
-- 2. O consumidor de pedido.aprovado passa a ler medidas e volumes.
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER justificado: chamado pelo despachante no recebimento do
-- evento (service_role), sem sessao de usuario; roda com o dono da funcao.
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
  v_comp       numeric;
  v_larg       numeric;
  v_alt        numeric;
  v_dimensoes  jsonb;
  v_cubado     numeric;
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
         nullif(btrim(i.dados->>'nf_numero'), ''),
         nullif(btrim(i.dados->>'comprimento_cm'), '')::numeric,
         nullif(btrim(i.dados->>'largura_cm'), '')::numeric,
         nullif(btrim(i.dados->>'altura_cm'), '')::numeric
    into v_pedido, v_remessa, v_nome, v_cnpj, v_endereco, v_cidade, v_estado, v_cep,
         v_contato, v_telefone, v_email, v_peso, v_volumes, v_valor, v_nf,
         v_comp, v_larg, v_alt
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  if v_pedido is null then
    perform public.loggi_registrar_falha('pedido.aprovado', p_evento_id::text, 'sem_champions_pedido_id');
    return false;
  end if;

  -- Dimensoes e cubagem so existem quando as tres medidas vieram no evento.
  -- `jsonb_strip_nulls` deixa o jsonb no formato da 20261207210000.
  v_dimensoes := jsonb_strip_nulls(jsonb_build_object(
                   'comprimento', v_comp,
                   'largura',     v_larg,
                   'altura',      v_alt));
  if v_dimensoes = '{}'::jsonb then
    v_dimensoes := null;
  end if;
  v_cubado := public.loggi_peso_cubado_kg(v_comp, v_larg, v_alt, v_volumes);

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
           cnpj_destinatario = coalesce(cnpj_destinatario, v_cnpj),
           dimensoes     = coalesce(dimensoes, v_dimensoes),
           peso_cubado_kg = coalesce(peso_cubado_kg, v_cubado)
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
    peso_kg, volumes, valor_nf, nf_remessa, dimensoes, peso_cubado_kg,
    status, observacoes
  ) values (
    v_pedido, v_cliente, v_cnpj,
    coalesce(v_endereco, (select c.endereco_completo from public.clientes c where c.id = v_cliente)),
    nullif(concat_ws(' - ', v_contato, v_telefone), ''),
    v_peso, v_volumes, v_valor, v_nf, v_dimensoes, v_cubado,
    'aguardando_producao',
    'criada pelo evento pedido.aprovado'
  );

  return true;
end;
$$;
comment on function public.loggi_criar_entrega_do_pedido(uuid) is
  'Consome pedido.aprovado@1: cria a entrega com champions_pedido_id, cliente (acha/cria por CNPJ), destino, peso, volumes, dimensoes e peso cubado. Evento repetido apenas completa campos vazios.';

COMMIT;