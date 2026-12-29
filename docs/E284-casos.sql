\set ON_ERROR_STOP on
\pset pager off
-- E284: os casos do contrato, no banco descartavel.
begin;

-- --- Ida ---------------------------------------------------------------
-- Caso 5: uma parada so nao vira corrida.
do $$ begin
  begin
    perform public.corrida_loggi_gravar(
      '00000000-0000-4000-8000-000000000001'::uuid, 'coleta', now(),
      '[{"ordem":1,"papel":"coleta","local_nome":"A"}]'::jsonb, 150);
    raise exception 'FALHOU: aceitou corrida com 1 parada';
  exception when sqlstate '22023' then null; end;
end $$;

-- Caso 1: pedido completo grava.
do $$ begin
  perform public.corrida_loggi_gravar(
    '0b7d6a52-1111-4a10-9c10-000000000001'::uuid, 'coleta', '2027-01-11T10:00:00-03:00'::timestamptz,
    '[{"ordem":1,"papel":"coleta","local_nome":"Fornecedor","logradouro":"Rua A","numero":"10"},
      {"ordem":2,"papel":"entrega","local_nome":"Promo SP","logradouro":"Rua B","numero":"20"}]'::jsonb,
    150, 'utilitario', 3, 18.5);
  if not exists (select 1 from public.corridas_loggi where loggi_corrida_id='0b7d6a52-1111-4a10-9c10-000000000001') then
    raise exception 'FALHOU caso1: nao gravou';
  end if;
  raise notice 'caso1 OK: corrida gravada';
end $$;

-- Caso 2: clicar duas vezes devolve a MESMA corrida.
do $$
declare a uuid; b uuid;
begin
  select id into a from public.corridas_loggi where loggi_corrida_id = '0b7d6a52-1111-4a10-9c10-000000000001';
  perform public.corrida_loggi_gravar(
    '0b7d6a52-1111-4a10-9c10-000000000001'::uuid, 'coleta', now(),
    '[{"ordem":1},{"ordem":2}]'::jsonb, 150);
  select id into b from public.corridas_loggi where loggi_corrida_id = '0b7d6a52-1111-4a10-9c10-000000000001';
  if a <> b then raise exception 'FALHOU caso2: criou outra corrida'; end if;
  if (select count(*) from public.corridas_loggi) <> 1 then raise exception 'FALHOU caso2: duplicou'; end if;
  raise notice 'caso2 OK: clique duplo = uma corrida';
end $$;

-- Caso 4: acima do teto sem aprovacao nao publica.
-- O bloco `begin ... exception` de PL/pgSQL roda em subtransacao: o que ele
-- desfaz e tudo o que aconteceu dentro dele, inclusive a marca da corrida.
-- Por isso a prova e feita em duas etapas, sem envolver a chamada.
-- A marca e lida DENTRO do bloco que capturou a excecao: fora dele o proprio
-- SQL teria abortado a transacao. E a subtransacao do `exception` nao desfaz a
-- marca porque corrida_loggi_publicar a grava fora da sua propria subtransacao.
do $$
declare v_situacao text; v_ev uuid; v_outbox int;
begin
  v_ev := public.corrida_loggi_publicar('0b7d6a52-1111-4a10-9c10-000000000001'::uuid, 4000);
  if v_ev is not null then raise exception 'FALHOU caso4: publicou acima do teto'; end if;
  select count(*) into v_outbox from public.outbox where tipo = 'corrida.solicitada';
  if v_outbox <> 0 then raise exception 'FALHOU caso4: aviso foi para a outbox'; end if;
  select situacao into v_situacao from public.corridas_loggi
   where loggi_corrida_id = '0b7d6a52-1111-4a10-9c10-000000000001';
  if v_situacao is distinct from 'aguardando_aprovacao' then
    raise exception 'FALHOU caso4: situacao = %', v_situacao;
  end if;
  raise notice 'caso4 OK: acima de R$150 nao publica, fica aguardando_aprovacao';
end $$;

-- Caso 1b: dentro do teto publica e cria aviso na outbox.
do $$
declare v_ev uuid; n int;
begin
  update public.corridas_loggi set situacao = 'pedida' where loggi_corrida_id = '0b7d6a52-1111-4a10-9c10-000000000001';
  v_ev := public.corrida_loggi_publicar('0b7d6a52-1111-4a10-9c10-000000000001'::uuid, 149.90);
  if v_ev is null then raise exception 'FALHOU: sem destino ativo, nao publicou'; end if;
  select count(*) into n from public.outbox where tipo = 'corrida.solicitada';
  if n <> 1 then raise exception 'FALHOU: outbox tem % avisos', n; end if;
  raise notice 'caso1 OK: aviso corrida.solicitada na outbox';
end $$;

-- Caso 2b: publicar de novo nao duplica o aviso.
do $$
declare a uuid; b uuid; n int;
begin
  select evento_id into a from public.outbox where tipo = 'corrida.solicitada';
  b := public.corrida_loggi_publicar('0b7d6a52-1111-4a10-9c10-000000000001'::uuid);
  select count(*) into n from public.outbox where tipo = 'corrida.solicitada';
  if n <> 1 then raise exception 'FALHOU: duplicou aviso'; end if;
  if a <> b then raise exception 'FALHOU: devolveu evento diferente'; end if;
  raise notice 'caso2b OK: um aviso so';
end $$;

-- O aviso carrega valor_maximo e os ids do Loggi.
select dados->>'valor_maximo' as valor_maximo_no_aviso,
       ids->>'loggi_corrida_id' as id_no_aviso,
       chave_unica
  from public.outbox where tipo = 'corrida.solicitada';

-- --- Volta -------------------------------------------------------------
-- Caso 12: ON_GOING grava nome/placa; PICKED_UP coleta; COMPLETED grava custo.
select public.corrida_loggi_aplicar_status('lak:1:ON_GOING','0b7d6a52-1111-4a10-9c10-000000000001','9f1c2b30-3333-4a10-9c10-000000000003','L-1','ON_GOING', now(), 'Motorista','AAA0A00', null, null) as c12a;
select public.corrida_loggi_aplicar_status('lak:1:PICKED_UP','0b7d6a52-1111-4a10-9c10-000000000001','9f1c2b30-3333-4a10-9c10-000000000003','L-1','PICKED_UP', now()+interval '1 min') as c12b;
select situacao, motorista_primeiro_nome, veiculo_placa from public.corridas_loggi where loggi_corrida_id='0b7d6a52-1111-4a10-9c10-000000000001';
select public.corrida_loggi_aplicar_status('lak:1:COMPLETED','0b7d6a52-1111-4a10-9c10-000000000001','9f1c2b30-3333-4a10-9c10-000000000003','L-1','COMPLETED', now()+interval '2 min', 'Motorista','AAA0A00', 48.90, null) as c12c;
select situacao, custo from public.corridas_loggi where loggi_corrida_id='0b7d6a52-1111-4a10-9c10-000000000001';

-- Caso 14: COMPLETED duas vezes nao reescreve o custo.
select public.corrida_loggi_aplicar_status('lak:1:COMPLETED2','0b7d6a52-1111-4a10-9c10-000000000001','9f1c2b30-3333-4a10-9c10-000000000003','L-1','COMPLETED', now()+interval '3 min', null,null, 999.00, null) as c14;
select custo as custo_nao_reescrito from public.corridas_loggi where loggi_corrida_id='0b7d6a52-1111-4a10-9c10-000000000001';

-- Caso 13: estado final nao volta atras.
select public.corrida_loggi_aplicar_status('lak:1:LATE','0b7d6a52-1111-4a10-9c10-000000000001',null,null,'PICKED_UP', now()-interval '1 h') as c13;
select situacao as continua_entregue from public.corridas_loggi where loggi_corrida_id='0b7d6a52-1111-4a10-9c10-000000000001';

-- Caso 15: cancelada devolve para a fila com motivo.
select public.corrida_loggi_gravar('0b7d6a52-9999-4a10-9c10-000000000002'::uuid,'entrega',now(),'[{"ordem":1},{"ordem":2}]'::jsonb, 200) is not null as c15_gravou;
select public.corrida_loggi_aplicar_status('lak:2:CANCELED','0b7d6a52-9999-4a10-9c10-000000000002',null,null,'CANCELED', now(), null,null,null,'recusada_na_conferencia') as c15;
select situacao, motivo from public.corridas_loggi where loggi_corrida_id='0b7d6a52-9999-4a10-9c10-000000000002';
-- grafia CANCELLED tambem vale
select public.corrida_loggi_gravar('0b7d6a52-9999-4a10-9c10-000000000003'::uuid,'entrega',now(),'[{"ordem":1},{"ordem":2}]'::jsonb, 200) is not null as c15b_gravou;
select public.corrida_loggi_aplicar_status('lak:3:CANCELLED','0b7d6a52-9999-4a10-9c10-000000000003',null,null,'CANCELLED', now()) as c15b;
select situacao from public.corridas_loggi where loggi_corrida_id='0b7d6a52-9999-4a10-9c10-000000000003';

-- Caso 16: id desconhecido -> guarda aviso, nao cria corrida.
select public.corrida_loggi_aplicar_status('lak:9:x','00000000-0000-4000-8000-0000000000ff',null,null,'ON_GOING', now()) as c16;
-- Regra 5: sem loggi_corrida_id.
select public.corrida_loggi_aplicar_status('lak:9:y',null,'9f1c2b30-3333-4a10-9c10-000000000009',null,'COMPLETED', now()) as c5;
select count(*) as orfaos from public.corridas_loggi_aviso_orfao;
select count(*) as corridas_criadas from public.corridas_loggi;

-- Caso 10: status desconhecido nao inventa andamento.
select public.corrida_loggi_aplicar_status('lak:4:zzz','0b7d6a52-9999-4a10-9c10-000000000002',null,null,'ALGO_NOVO', now()+interval '5 min') as c10;

rollback;