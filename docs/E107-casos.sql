\set ON_ERROR_STOP 0
\pset pager off
-- Dados de prova
insert into auth.users(id,email) values
 ('11111111-1111-1111-1111-111111111111','admin@x.com'),
 ('22222222-2222-2222-2222-222222222222','dev@x.com'),
 ('33333333-3333-3333-3333-333333333333','user@x.com')
on conflict do nothing;
insert into public.user_roles(user_id,role) values
 ('11111111-1111-1111-1111-111111111111','admin'),
 ('22222222-2222-2222-2222-222222222222','dev'),
 ('33333333-3333-3333-3333-333333333333','user')
on conflict do nothing;
insert into public.transportadoras(id,nome,credentials) values
 ('aaaaaaaa-0000-0000-0000-000000000001','Rodonaves','{"usuario":"velho","senha":"velho"}')
on conflict do nothing;

\echo '=== 1. admin grava a chave'
select set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111"}',false);
set role authenticated;
select public.transportadora_credenciais_gravar('aaaaaaaa-0000-0000-0000-000000000001','RODONAVES_USERNAME','joaquim') as "1_admin_grava";
select public.transportadora_credenciais_gravar('aaaaaaaa-0000-0000-0000-000000000001','RODONAVES_PASSWORD','s3nha') as "1b_admin_grava2";
reset role;

\echo '=== 2. admin ve as chaves, nunca o valor'
set role authenticated;
select public.transportadora_credenciais_chaves('aaaaaaaa-0000-0000-0000-000000000001') as "2_admin_chaves";
reset role;

\echo '=== 3. dev TAMBEM le (o que a E107 pede)'
select set_config('request.jwt.claims','{"sub":"22222222-2222-2222-2222-222222222222"}',false);
set role authenticated;
select public.transportadora_credenciais_chaves('aaaaaaaa-0000-0000-0000-000000000001') as "3_dev_chaves";
reset role;

\echo '=== 4. dev grava'
set role authenticated;
select public.transportadora_credenciais_gravar('aaaaaaaa-0000-0000-0000-000000000001','RODONAVES_CNPJ','123') as "4_dev_grava";
reset role;

\echo '=== 5. usuario comum NAO le (espera 42501)'
select set_config('request.jwt.claims','{"sub":"33333333-3333-3333-3333-333333333333"}',false);
set role authenticated;
select public.transportadora_credenciais_chaves('aaaaaaaa-0000-0000-0000-000000000001') as "5_user_le";
reset role;

\echo '=== 6. usuario comum NAO grava (espera 42501)'
set role authenticated;
select public.transportadora_credenciais_gravar('aaaaaaaa-0000-0000-0000-000000000001','X','y') as "6_user_grava";
reset role;

\echo '=== 7. usuario comum NAO le o valor pelo servidor (espera 42501)'
set role authenticated;
select public.transportadora_credencial_para_servidor('aaaaaaaa-0000-0000-0000-000000000001','RODONAVES_PASSWORD') as "7_user_servidor";
reset role;

\echo '=== 8. o SERVIDOR le o valor em claro'
select public.transportadora_credencial_para_servidor('aaaaaaaa-0000-0000-0000-000000000001','RODONAVES_PASSWORD') as "8_servidor_senha";

\echo '=== 9. chave que nao existe devolve NULL (a edge cai no Deno.env)'
select public.transportadora_credencial_para_servidor('aaaaaaaa-0000-0000-0000-000000000001','NAO_EXISTE') as "9_servidor_ausente";

\echo '=== 10. transportadora sem credencial devolve NULL'
select public.transportadora_credencial_para_servidor(gen_random_uuid(),'RODONAVES_PASSWORD') as "10_sem_cred";

\echo '=== 11. anonimo nao chama nada'
set role anon;
select public.transportadora_credenciais_chaves('aaaaaaaa-0000-0000-0000-000000000001') as "11_anon";
select public.transportadora_credencial_para_servidor('aaaaaaaa-0000-0000-0000-000000000001','RODONAVES_PASSWORD') as "11b_anon_servidor";
reset role;

\echo '=== 12. a trilha registra quem mudou o que, sem o valor'
select chave_alterada, ator_email, acao from public.transportadora_credenciais_trilha order by criado_em;

\echo '=== 13. o valor antigo em claro foi apagado'
select credentials as "13_credentials_claro", credentials_cifradas is not null as "13_cifrado" from public.transportadoras where id='aaaaaaaa-0000-0000-0000-000000000001';
