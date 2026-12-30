-- Casos novos da E284 (laudo do Lux na #1504): aprovacao, recusa e barreira do status.
-- Rodar depois das duas migrations + base de ensaio.
\set ON_ERROR_STOP off
\pset pager off
\set ON_ERROR_STOP off
begin;

-- Atores: gestor, admin, comum
insert into auth.users (id) values
  ('aaaaaaaa-0000-0000-0000-000000000001'),
  ('aaaaaaaa-0000-0000-0000-000000000002'),
  ('aaaaaaaa-0000-0000-0000-000000000003')
on conflict do nothing;
insert into public.profiles (id, cargo) values
  ('aaaaaaaa-0000-0000-0000-000000000001','gestor'),
  ('aaaaaaaa-0000-0000-0000-000000000002',null),
  ('aaaaaaaa-0000-0000-0000-000000000003','vendedor')
on conflict (id) do nothing;
insert into public.user_roles (user_id, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001','user'),
  ('aaaaaaaa-0000-0000-0000-000000000002','admin'),
  ('aaaaaaaa-0000-0000-0000-000000000003','user')
on conflict do nothing;
select set_config('request.jwt.claims', '{"sub":"AAAAAAAA-0000-0000-0000-000000000001"}', false) is not null as x;

select (public.corrida_loggi_gravar(
      p_loggi_corrida_id => 'b0000000-0000-0000-0000-000000000001'::uuid,
  p_tipo => 'entrega', p_valor_maximo => 150, p_solicitada_em => now(),
  p_paradas => '[{"ordem":1,"papel":"coleta"},{"ordem":2,"papel":"entrega"}]'::jsonb
)).loggi_corrida_id is not null as "1_gravou";

\echo '=== CASO 1: barrada em 200 nao publica'
select public.corrida_loggi_publicar('b0000000-0000-0000-0000-000000000001', 200) is null as "1_barrou";
select situacao = 'aguardando_aprovacao' as "1_situacao_ok" from public.corridas_loggi
 where loggi_corrida_id='b0000000-0000-0000-0000-000000000001';

\echo '=== CASO 2: status do Lalamove nao movimenta a barrada'
select public.corrida_loggi_aplicar_status(
  'corrida:b0000000-0000-0000-0000-000000000001:ong',
  'b0000000-0000-0000-0000-000000000001'::uuid, null, null, 'ON_GOING', now()) = 'guardado:aguardando_aprovacao' as "2_guardou";
select situacao = 'aguardando_aprovacao' as "2_nao_andou" from public.corridas_loggi
 where loggi_corrida_id='b0000000-0000-0000-0000-000000000001';

\echo '=== CASO 3: usuario comum NAO aprova'
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000003"}', false) is not null as x;
do $$ begin
  perform public.corrida_loggi_aprovar('b0000000-0000-0000-0000-000000000001', 200, 'quero');
  raise notice 'FALHOU: comum aprovou';
exception when insufficient_privilege then raise notice 'OK: comum recusado (42501)';
end $$;
reset role;
commit;

\echo '=== CASO 4: motivo vazio NAO aprova'
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001"}', false) is not null as x;
do $$ begin
  perform public.corrida_loggi_aprovar('b0000000-0000-0000-0000-000000000001', 200, '   ');
  raise notice 'FALHOU: aprovou sem motivo';
exception when invalid_parameter_value then raise notice 'OK: motivo obrigatorio';
end $$;

\echo '=== CASO 5: gestor aprova em 200 e a corrida SAI'
select public.corrida_loggi_aprovar('b0000000-0000-0000-0000-000000000001', 200, 'dono liberou pelo WhatsApp') is not null as "5_publicou";
select situacao in ('publicada','a_caminho','procurando_motorista') as "5_saiu",
       aprovado_por = 'aaaaaaaa-0000-0000-0000-000000000001'::uuid as "5_quem",
       aprovado_em is not null as "5_quando",
       aprovacao_motivo is not null as "5_porque",
       valor_maximo = 200 as "5_teto_novo",
       publicada_em is not null as "5_publicada_em"
  from public.corridas_loggi where loggi_corrida_id='b0000000-0000-0000-0000-000000000001';
select count(*) = 0 as "5_aviso_limpo" from public.corridas_loggi_aviso_aprovacao
 where loggi_corrida_id='b0000000-0000-0000-0000-000000000001';
select count(*) = 1 as "5_um_aviso_na_outbox" from public.outbox
 where chave_unica = 'corrida:b0000000-0000-0000-0000-000000000001:solicitada';

\echo '=== CASO 6: aprovar de novo e idempotente'
select public.corrida_loggi_aprovar('b0000000-0000-0000-0000-000000000001', 200, 'de novo') is not null as "6_idempotente";
select count(*) = 1 as "6_nao_duplicou" from public.outbox
 where chave_unica = 'corrida:b0000000-0000-0000-0000-000000000001:solicitada';

\echo '=== CASO 7: recusa por gestor encerra sem publicar'
select (public.corrida_loggi_gravar(
      p_loggi_corrida_id => 'b0000000-0000-0000-0000-000000000002'::uuid,
  p_tipo => 'coleta', p_valor_maximo => 150, p_solicitada_em => now(),
  p_paradas => '[{"ordem":1,"papel":"coleta"},{"ordem":2,"papel":"entrega"}]'::jsonb
)).loggi_corrida_id is not null as "7_gravou";
select public.corrida_loggi_publicar('b0000000-0000-0000-0000-000000000002', 400) is null as "7_barrou";
select public.corrida_loggi_recusar('b0000000-0000-0000-0000-000000000002', 'caro demais') = 'recusada' as "7_recusou";
select situacao = 'devolvida' as "7_encerrou",
       recusado_por is not null as "7_quem",
       recusa_motivo = 'caro demais' as "7_motivo"
  from public.corridas_loggi where loggi_corrida_id='b0000000-0000-0000-0000-000000000002';
select count(*) = 0 as "7_nao_publicou" from public.outbox
 where chave_unica = 'corrida:b0000000-0000-0000-0000-000000000002:solicitada';

\echo '=== CASO 8: recusar o que ja saiu nao vale'
do $$ begin
  perform public.corrida_loggi_recusar('b0000000-0000-0000-0000-000000000001', 'tarde');
  raise notice 'FALHOU: recusou publicada';
exception when invalid_parameter_value then raise notice 'OK: recusa de publicada barrada';
end $$;

\echo '=== CASO 9: admin tambem aprova (nao so gestor)'
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002"}', false) is not null as x;
select (public.corrida_loggi_gravar(
      p_loggi_corrida_id => 'b0000000-0000-0000-0000-000000000003'::uuid,
  p_tipo => 'transferencia', p_valor_maximo => 150, p_solicitada_em => now(),
  p_paradas => '[{"ordem":1,"papel":"coleta"},{"ordem":2,"papel":"entrega"}]'::jsonb
)).loggi_corrida_id is not null as "9_gravou";
select public.corrida_loggi_publicar('b0000000-0000-0000-0000-000000000003', 900) is null as "9_barrou";
select public.corrida_loggi_aprovar('b0000000-0000-0000-0000-000000000003', 900, 'admin liberou') is not null as "9_admin_aprovou";

\echo '=== CASO 10: ninguem logado nao aprova'
do $$ begin
  perform set_config('request.jwt.claims', '{}', false);
  perform public.corrida_loggi_aprovar('b0000000-0000-0000-0000-000000000001', 300, 'x');
  raise notice 'FALHOU: anonimo aprovou';
exception when insufficient_privilege then raise notice 'OK: sem sessao recusado';
end $$;
commit;
