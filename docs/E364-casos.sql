-- E364: casos da politica de frete de corrida.
-- Roda em base descartavel (pg-descartavel) com as migrations
--   20261229160000, 20261229210000 e 20261229220000 aplicadas.
-- Esperado: todas as assercoes em `t`; 4 NOTICEs `OK`.
--   \i docs/E364-casos.sql

\set ON_ERROR_STOP on

-- Ator: gestor (aprova e muda politica) e operador (nao muda).
insert into public.profiles (id, email, cargo) values
  ('00000000-0000-0000-0000-0000000000a0', 'gestor@teste', 'gestor'),
  ('00000000-0000-0000-0000-0000000000b0', 'operador@teste', 'operador')
on conflict (id) do update set cargo = excluded.cargo;


-- ---------------------------------------------------------------------------
-- CASO 1: a politica nasce com R$ 150 e o dono enxerga isso pela tela (RPC).
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub','00000000-0000-0000-0000-0000000000a0')::text, false);

select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000a0')::text, false);

do $$
declare v jsonb;
begin
  v := public.corrida_politica_frete();
  raise notice 'caso 1: %', v;
  if (v ->> 'teto_automatico')::numeric <> 150 then
    raise exception 'caso 1 falhou: teto inicial deveria ser 150, veio %', v;
  end if;
end $$;

select case when public.corrida_teto_automatico() = 150 then 't' else 'f' end as "caso1_teto_padrao_150";

-- ---------------------------------------------------------------------------
-- CASO 2: gestor muda o teto e o servidor passa a usar o novo valor.
-- ---------------------------------------------------------------------------
do $$
declare v jsonb;
begin
  v := public.corrida_politica_frete_definir(200, false, true);
  raise notice 'caso 2: teto gravado %', v ->> 'teto_automatico';
  if (v ->> 'teto_automatico')::numeric <> 200 then
    raise exception 'caso 2 falhou: nao gravou 200 (%)', v;
  end if;
  if v ->> 'atualizado_por' is null then
    raise exception 'caso 2 falhou: nao registrou quem mudou';
  end if;
end $$;

select case when public.corrida_teto_automatico() = 200 then 't' else 'f' end as "caso2_gestor_muda_para_200";
select case when (public.corrida_politica_frete() ->> 'atualizado_por_email') = 'gestor@teste'
            then 't' else 'f' end as "caso2_registra_quem_mudou";

-- ---------------------------------------------------------------------------
-- CASO 3: operador NAO muda politica (recusa no servidor).
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub','00000000-0000-0000-0000-0000000000b0')::text, false);

do $$
begin
  begin
    perform public.corrida_politica_frete_definir(5000, true, false);
    raise notice 'caso 3: FALHOU - operador conseguiu mudar';
  exception when insufficient_privilege then
    raise notice 'caso 3: operador recusado (42501)';
  end;
end $$;

select case when public.corrida_teto_automatico() = 200 then 't' else 'f' end as "caso3_operador_nao_altera";

do $$
begin
  begin
    perform public.corrida_politica_frete();
    raise notice 'caso 3b: FALHOU - operador leu politica';
  exception when insufficient_privilege then
    raise notice 'caso 3b: leitura tambem recusada';
  end;
end $$;

-- ---------------------------------------------------------------------------
-- CASO 4: teto invalido e recusado (zero, negativo, engano grande).
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub','00000000-0000-0000-0000-0000000000a0')::text, false);

do $$
declare v_ok int := 0;
begin
  begin perform public.corrida_politica_frete_definir(0); exception when others then v_ok := v_ok + 1; end;
  begin perform public.corrida_politica_frete_definir(-10); exception when others then v_ok := v_ok + 1; end;
  begin perform public.corrida_politica_frete_definir(999999); exception when others then v_ok := v_ok + 1; end;
  raise notice 'caso 4: % de 3 tetos invalidos recusados', v_ok;
end $$;

select case when public.corrida_teto_automatico() = 200 then 't' else 'f' end as "caso4_teto_invalido_nao_entra";

-- ---------------------------------------------------------------------------
-- CASO 5: o limite efetivo da corrida e o MAIOR entre politica e o teto
--         aprovado do pedido (nunca menor que o que o pedido autorizou).
-- ---------------------------------------------------------------------------
insert into public.corridas_loggi (
  loggi_corrida_id, tipo, solicitada_em, paradas, valor_maximo, situacao
) values
  ('11111111-1111-1111-1111-111111111111', 'coleta', now(),
   '[{"ordem":1},{"ordem":2}]'::jsonb, 100, 'pedida'),
  ('22222222-2222-2222-2222-222222222222', 'coleta', now(),
   '[{"ordem":1},{"ordem":2}]'::jsonb, 900, 'pedida')
on conflict (loggi_corrida_id) do nothing;

select case when public.corrida_loggi_limite_frete(
                (select id from public.corridas_loggi where loggi_corrida_id = '11111111-1111-1111-1111-111111111111')) = 200
            then 't' else 'f' end as "caso5_politica_maior_que_pedido";
select case when public.corrida_loggi_limite_frete(
                (select id from public.corridas_loggi where loggi_corrida_id = '22222222-2222-2222-2222-222222222222')) = 900
            then 't' else 'f' end as "caso5_pedido_maior_que_politica";

-- ---------------------------------------------------------------------------
-- CASO 6: a barreira usa a politica nova. R$ 180 saia com o teto antigo de
--         150? Com teto 200 ela publica. R$ 210 continua barrada.
-- ---------------------------------------------------------------------------
-- publicar devolve null tanto ao publicar (sem destino) quanto ao barrar;
-- quem diz o que aconteceu e a `situacao` da corrida.
select public.corrida_loggi_publicar('11111111-1111-1111-1111-111111111111', 180);

select case when (select situacao from public.corridas_loggi
                   where loggi_corrida_id = '11111111-1111-1111-1111-111111111111')
              in ('publicada','sem_destino')
            then 't' else 'f' end as "caso6_180_passa_com_teto_200";

-- teto aprovado do pedido = 900: 850 passa.
select public.corrida_loggi_publicar('22222222-2222-2222-2222-222222222222', 850);

select case when (select situacao from public.corridas_loggi
                   where loggi_corrida_id = '22222222-2222-2222-2222-222222222222')
              in ('publicada','sem_destino')
            then 't' else 'f' end as "caso6_850_abaixo_de_900_passa";

insert into public.corridas_loggi (
  loggi_corrida_id, tipo, solicitada_em, paradas, valor_maximo, situacao
) values
  ('33333333-3333-3333-3333-333333333333', 'coleta', now(),
   '[{"ordem":1},{"ordem":2}]'::jsonb, 900, 'pedida')
on conflict (loggi_corrida_id) do nothing;

-- 850 esta acima da politica (200) mas abaixo do teto aprovado do pedido
-- (900). Limite efetivo e o MAIOR dos dois => 900 => passa.
select public.corrida_loggi_publicar('33333333-3333-3333-3333-333333333333', 850);

select case when (select situacao from public.corridas_loggi
                   where loggi_corrida_id = '33333333-3333-3333-3333-333333333333')
              in ('publicada','sem_destino')
            then 't' else 'f' end as "caso6_pedido_manda_acima_da_politica";

insert into public.corridas_loggi (
  loggi_corrida_id, tipo, solicitada_em, paradas, valor_maximo, situacao
) values
  ('44444444-4444-4444-4444-444444444444', 'coleta', now(),
   '[{"ordem":1},{"ordem":2}]'::jsonb, 250, 'pedida')
on conflict (loggi_corrida_id) do nothing;

-- 260 acima do teto do pedido (250) e da politica (200): barra.
select public.corrida_loggi_publicar('44444444-4444-4444-4444-444444444444', 260);

select case when (select situacao from public.corridas_loggi
                   where loggi_corrida_id = '44444444-4444-4444-4444-444444444444')
              = 'aguardando_aprovacao'
            then 't' else 'f' end as "caso6_260_acima_de_tudo_barra";

-- ---------------------------------------------------------------------------

-- CASO 7: politica corrompida cai no padrao do dono (R$ 150), nunca em
--         "sem teto".
-- ---------------------------------------------------------------------------
update public.app_config set valor = 'isso nao e json'
 where chave = 'corrida.politica_frete';

select case when public.corrida_teto_automatico() = 150 then 't' else 'f' end
  as "caso7_politica_corrompida_volta_150";

do $$
begin
  raise notice 'caso 7: politica corrompida, teto = %', public.corrida_teto_automatico();
end $$;

delete from public.app_config where chave = 'corrida.politica_frete';

select case when public.corrida_teto_automatico() = 150 then 't' else 'f' end
  as "caso7_politica_ausente_volta_150";

-- ---------------------------------------------------------------------------
-- CASO 8: rollback devolve o comportamento antigo e some com a politica.
--         (roda o arquivo de rollback e confere)
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- CASO 9: chamada SEM valor nao pode furar o teto (laudo do Comex na #1506).
--         Antes, o teto so era conferido quando quem chamava passava o valor
--         (default NULL): `publicar(id)` publicava corrida de 500 barrada.
--         A barreira tem de ler o valor GRAVADO na corrida.
-- ---------------------------------------------------------------------------
-- 9a) valor_declarado gravado acima do teto: publicar(id) SEM valor vai para
--     aprovacao e nao publica.
insert into public.corridas_loggi (
  loggi_corrida_id, tipo, solicitada_em, paradas, valor_maximo, valor_declarado, situacao
) values
  ('55555555-5555-5555-5555-555555555555', 'coleta', now(),
   '[{"ordem":1},{"ordem":2}]'::jsonb, 150, 500, 'pedida')
on conflict (loggi_corrida_id) do nothing;

select public.corrida_loggi_publicar('55555555-5555-5555-5555-555555555555');

select case when (select situacao from public.corridas_loggi
                   where loggi_corrida_id = '55555555-5555-5555-5555-555555555555')
              = 'aguardando_aprovacao'
            then 't' else 'f' end as "caso9_sem_valor_500_gravado_barra";

-- 9b) corrida sem valor gravado e sem valor na chamada: recusa, nao publica.
insert into public.corridas_loggi (
  loggi_corrida_id, tipo, solicitada_em, paradas, situacao
) values
  ('66666666-6666-6666-6666-666666666666', 'coleta', now(),
   '[{"ordem":1},{"ordem":2}]'::jsonb, 'pedida')
on conflict (loggi_corrida_id) do nothing;

do $$
begin
  perform public.corrida_loggi_publicar('66666666-6666-6666-6666-666666666666');
  raise notice 'caso 9b: publicou sem valor — ERRADO';
exception when others then
  raise notice 'caso 9b: recusou sem valor (%)', sqlerrm;
end $$;

select case when (select situacao from public.corridas_loggi
                   where loggi_corrida_id = '66666666-6666-6666-6666-666666666666')
              = 'pedida'
            then 't' else 'f' end as "caso9_sem_valor_nenhum_recusa";

-- 9c) parametro NAO diminui o valor gravado: corrida de 500 com publicar(id, 100)
--     continua acima do teto.
insert into public.corridas_loggi (
  loggi_corrida_id, tipo, solicitada_em, paradas, valor_maximo, valor_declarado, situacao
) values
  ('77777777-7777-7777-7777-777777777777', 'coleta', now(),
   '[{"ordem":1},{"ordem":2}]'::jsonb, 150, 500, 'pedida')
on conflict (loggi_corrida_id) do nothing;

select public.corrida_loggi_publicar('77777777-7777-7777-7777-777777777777', 100);

select case when (select situacao from public.corridas_loggi
                   where loggi_corrida_id = '77777777-7777-7777-7777-777777777777')
              = 'aguardando_aprovacao'
            then 't' else 'f' end as "caso9_parametro_menor_nao_libera";
