-- E382: envio parcial so sai com autorizacao do Coordenador Comercial.
--
-- Roda em banco descartavel, com a estrutura real montada aqui (evento_inbox,
-- entregas, entrega_itens e o tratador do Loggi). NAO roda em producao.
--   URL=$(pg-descartavel subir --horas 1 | grep -oE 'postgres(ql)?://[^ ]+')
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/e382_estrutura_minima.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101070000_e382_envio_parcial_autorizado.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/e382_envio_parcial_autorizado.sql
-- O teste termina em ROLLBACK: nao deixa dado para tras.
\set ON_ERROR_STOP on
BEGIN;

DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Estrutura minima: vem de supabase/tests/e382_estrutura_minima.sql (rodar antes).

-- Os tratadores que a E382 nao mexe.
CREATE OR REPLACE FUNCTION public.loggi_vincular_nf_autorizada(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_vincular_romaneio(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_aplicar_prazo_iniciado(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_criar_entrega_do_pedido(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_criar_coleta_da_compra(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION public.loggi_planejar_coleta_autorizada(uuid) RETURNS boolean
LANGUAGE sql AS $$ SELECT true $$;

-- Total do pedido: vem de pedido.formalizado (E382 correcao). ped-1: A 100, B 50.
-- ped-2: A 10. Sem o total, a remessa e recusada com motivo proprio.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
  ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a01', 'pedido.formalizado@2',
   '{"champions_pedido_id":"ped-1"}'::jsonb,
   '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":100},{"champions_item_id":"item-b","quantidade":50}]}'::jsonb),
  ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a02', 'pedido.formalizado@2',
   '{"champions_pedido_id":"ped-2"}'::jsonb,
   '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":10}]}'::jsonb);
DO $$
BEGIN
  IF NOT public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a01')
     OR NOT public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a02') THEN
    RAISE EXCEPTION 'E382: pedido.formalizado sem tratador';
  END IF;
END $$;

-- Pedido ped-1 com as remessas r1, r2, r3; ped-2 para o cancelamento; sem pedido para
-- a remessa solta.
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'ped-1'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'ped-1'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'ped-1'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'ped-2'),
  ('cccccccc-0000-0000-0000-000000000001', NULL);

-- A partir da 20270101060000 a conferencia e no despacho, nao ao gravar o item:
-- gravar item nunca falha, e o despacho que recusa.
CREATE FUNCTION pg_temp.despacha(p_entrega uuid, p_itens jsonb)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_item jsonb; v_status text;
BEGIN
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
    VALUES (p_entrega, v_item->>'champions_item_id', (v_item->>'quantidade')::numeric)
    ON CONFLICT (entrega_id, champions_item_id) DO UPDATE SET quantidade = excluded.quantidade;
  END LOOP;
  BEGIN
    PERFORM public.loggi_confirmar_despacho(p_entrega, current_date);
    UPDATE public.entregas SET status = 'despachado', data_despacho = now()
     WHERE id = p_entrega;
    v_status := 'passou';
  EXCEPTION WHEN insufficient_privilege THEN
    v_status := SQLERRM;
  END;
  RETURN v_status;
END $$;

CREATE FUNCTION pg_temp.espera_recusa(p_entrega uuid, p_itens jsonb, p_caso text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_r text;
BEGIN
  v_r := pg_temp.despacha(p_entrega, p_itens);
  IF v_r = 'passou' THEN
    RAISE EXCEPTION 'E382 %: deveria ter recusado', p_caso;
  END IF;
END $$;

CREATE FUNCTION pg_temp.espera_passar(p_entrega uuid, p_itens jsonb, p_caso text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_r text;
BEGIN
  v_r := pg_temp.despacha(p_entrega, p_itens);
  IF v_r <> 'passou' THEN
    RAISE EXCEPTION 'E382 %: deveria ter passado, recusou com %', p_caso, v_r;
  END IF;
END $$;

-- Caso 1: remessa A 60, sem autorizacao: recusa.
SELECT pg_temp.espera_recusa('aaaaaaaa-0000-0000-0000-000000000001',
  '[{"champions_item_id":"item-a","quantidade":60}]', 'caso 1');

-- Caso 8: a autorizacao chega antes do pedido e fica guardada.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a11', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-1","champions_decisao_id":"dec-1"}'::jsonb,
  '{"pedido_numero":"PED-1","assunto":"envio_parcial","decisao":"aprovada","tomada_em":"2026-12-29T14:13:12Z",
    "itens":[{"champions_item_id":"item-a","quantidade":60},{"champions_item_id":"item-b","quantidade":10}]}'::jsonb),
 ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a12', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-2","champions_decisao_id":"dec-9"}'::jsonb,
  '{"pedido_numero":"PED-2","assunto":"alteracao","decisao":"aprovada","tomada_em":"2026-12-29T14:13:12Z"}'::jsonb),
 -- Caso 6: mesma decisao, outro evento (republicacao).
 ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a13', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-1","champions_decisao_id":"dec-1"}'::jsonb,
  '{"pedido_numero":"PED-1","assunto":"envio_parcial","decisao":"aprovada","tomada_em":"2026-12-29T14:13:12Z",
    "itens":[{"champions_item_id":"item-a","quantidade":60}]}'::jsonb);

DO $$
BEGIN
  IF NOT public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a11') THEN
    RAISE EXCEPTION 'E382 caso 8: o tratador recusou o aviso de envio parcial';
  END IF;
  IF (SELECT count(*) FROM public.envio_parcial_autorizacoes) <> 2 THEN
    RAISE EXCEPTION 'E382 caso 8: deveria ter guardado 2 itens';
  END IF;
  -- Caso 11: outro assunto nao mexe nas autorizacoes e responde "sem tratador".
  IF public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a12') THEN
    RAISE EXCEPTION 'E382 caso 11: assunto alteracao deveria responder sem tratador';
  END IF;
  -- Caso 5 e 6: mesmo aviso e republicacao nao somam.
  PERFORM public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a11');
  PERFORM public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a13');
  IF public.loggi_autorizado_envio_parcial('ped-1', 'item-a') <> 60 THEN
    RAISE EXCEPTION 'E382 caso 5/6: somou de novo (%)',
      public.loggi_autorizado_envio_parcial('ped-1', 'item-a');
  END IF;
  IF (SELECT count(*) FROM public.envio_parcial_autorizacoes) <> 2 THEN
    RAISE EXCEPTION 'E382 caso 11: assunto alteracao mexeu nas autorizacoes';
  END IF;
END $$;

-- Caso 2: remessa A 60 + B 50 (o resto que falta do pedido): despacha. So A 60
-- sem B deixa o pedido aberto e a remessa nao fecha o total; recusa.
SELECT pg_temp.espera_recusa('aaaaaaaa-0000-0000-0000-000000000001',
  '[{"champions_item_id":"item-a","quantidade":60}]', 'caso 2 (A 60 sem B)');
SELECT pg_temp.espera_passar('aaaaaaaa-0000-0000-0000-000000000001',
  '[{"champions_item_id":"item-a","quantidade":60},{"champions_item_id":"item-b","quantidade":50}]', 'caso 2');

-- Caso 3 (contrato): depois do 2 (A 60 despachado), remessa A 1 (faltam 40 de A
-- e 50 de B): recusa, porque o autorizado de A (60) ja saiu inteiro. A regra do
-- despacho: ja saiu + esta remessa > autorizado e a remessa deixa o item
-- incompleto (60 + 1 = 61 < 100).
SELECT pg_temp.espera_recusa('aaaaaaaa-0000-0000-0000-000000000002',
  '[{"champions_item_id":"item-a","quantidade":1}]', 'caso 3 (A 1 depois de 60 autorizados)');

-- Caso 4 (contrato): remessa A 40 + B 50 fecha o pedido (60+40=100, 0+50=50):
-- completo nunca exige autorizacao. B 50 usa os 10 autorizados e o resto que
-- fecha o pedido; A 40 e o resto de A.
SELECT pg_temp.espera_passar('aaaaaaaa-0000-0000-0000-000000000003',
  '[{"champions_item_id":"item-a","quantidade":40},{"champions_item_id":"item-b","quantidade":50}]',
  'caso 4 (A 40 + B 50 fecha o pedido)');
-- Caso 7 (segunda autorizacao libera mais): pedido proprio ped-7 (A 100, B 50).
-- ped-1 ja fechou no caso 4 (A 60+40 = 100), entao nao tem saldo para isso.
-- Autorizado A 20 (dec-7a) -> remessa 0004 com A 20 despacha (20 <= 20).
-- Segunda autorizacao A 40 (dec-7b) -> autorizado passa a 60 e libera 40 de A
-- na remessa 0005: 20 ja saiu + 40 = 60 < 100, parcial, 60 <= 60 -> despacha.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a20', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-7"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":100},{"champions_item_id":"item-b","quantidade":50}]}'::jsonb),
 ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a21', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-7","champions_decisao_id":"dec-7a"}'::jsonb,
  '{"pedido_numero":"PED-7","assunto":"envio_parcial","decisao":"aprovada",
    "itens":[{"champions_item_id":"item-a","quantidade":20}]}'::jsonb);
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000004', 'ped-7'),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'ped-7');
DO $$
BEGIN
  IF NOT public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a20') THEN
    RAISE EXCEPTION 'E382 caso 7: pedido.formalizado do ped-7 sem tratador';
  END IF;
  IF NOT public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a21') THEN
    RAISE EXCEPTION 'E382 caso 7: decisao dec-7a sem tratador';
  END IF;
  IF public.loggi_autorizado_envio_parcial('ped-7', 'item-a') <> 20 THEN
    RAISE EXCEPTION 'E382 caso 7: autorizado deveria ser 20, veio %',
      public.loggi_autorizado_envio_parcial('ped-7', 'item-a');
  END IF;
END $$;
SELECT pg_temp.espera_recusa('aaaaaaaa-0000-0000-0000-000000000004',
  '[{"champions_item_id":"item-a","quantidade":20}]', 'caso 7 (A 20 sem B)');
SELECT pg_temp.espera_passar('aaaaaaaa-0000-0000-0000-000000000004',
  '[{"champions_item_id":"item-a","quantidade":20},{"champions_item_id":"item-b","quantidade":50}]',
  'caso 7 (20 de A liberados)');
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a22', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-7","champions_decisao_id":"dec-7b"}'::jsonb,
  '{"pedido_numero":"PED-7","assunto":"envio_parcial","decisao":"aprovada",
    "itens":[{"champions_item_id":"item-a","quantidade":40}]}'::jsonb);
DO $$
BEGIN
  IF NOT public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a22') THEN
    RAISE EXCEPTION 'E382 caso 7: decisao dec-7b sem tratador';
  END IF;
  IF public.loggi_autorizado_envio_parcial('ped-7', 'item-a') <> 60 THEN
    RAISE EXCEPTION 'E382 caso 7: autorizado deveria ser 60, veio %',
      public.loggi_autorizado_envio_parcial('ped-7', 'item-a');
  END IF;
END $$;
SELECT pg_temp.espera_passar('aaaaaaaa-0000-0000-0000-000000000005',
  '[{"champions_item_id":"item-a","quantidade":40},{"champions_item_id":"item-b","quantidade":50}]',
  'caso 7 (segunda autorizacao libera 40 de A)');

-- Recusa/desistencia nao autoriza.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a15', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-1","champions_decisao_id":"dec-3"}'::jsonb,
  '{"pedido_numero":"PED-1","assunto":"envio_parcial","decisao":"recusada","tomada_em":"2026-12-29T15:00:00Z"}'::jsonb);
DO $$
BEGIN
  IF NOT public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a15') THEN
    RAISE EXCEPTION 'E382: recusa do pedido de parcial deveria ser tratada (e nao autorizar)';
  END IF;
  IF (SELECT count(*) FROM public.envio_parcial_autorizacoes WHERE champions_decisao_id = 'dec-3') <> 0 THEN
    RAISE EXCEPTION 'E382: decisao recusada virou autorizacao';
  END IF;
END $$;

-- Fora do escopo: remessa de pedido sem elo com o Champions continua passando.
SELECT pg_temp.espera_passar('cccccccc-0000-0000-0000-000000000001',
  '[{"champions_item_id":"item-a","quantidade":5}]', 'remessa sem pedido do Champions');

-- Caso 10: pedido cancelado depois da autorizacao: recusa.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a16', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-2","champions_decisao_id":"dec-9b"}'::jsonb,
  '{"pedido_numero":"PED-2","assunto":"envio_parcial","decisao":"aprovada",
    "itens":[{"champions_item_id":"item-a","quantidade":10}]}'::jsonb),
 ('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a17', 'pedido.cancelado@1',
  '{"champions_pedido_id":"ped-2"}'::jsonb,
  '{"pedido_numero":"PED-2","motivo_codigo":"cliente_desistiu"}'::jsonb);
DO $$
BEGIN
  PERFORM public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a16');
  IF public.loggi_autorizado_envio_parcial('ped-2', 'item-a') <> 10 THEN
    RAISE EXCEPTION 'E382: autorizacao do ped-2 nao foi guardada';
  END IF;
  IF NOT public.loggi_processar_inbox('0b8f6c1e-2d47-4a53-9c1a-5f0e7d3b9a17') THEN
    RAISE EXCEPTION 'E382 caso 10: pedido cancelado nao foi tratado';
  END IF;
  IF public.loggi_autorizado_envio_parcial('ped-2', 'item-a') <> 0 THEN
    RAISE EXCEPTION 'E382 caso 10: pedido cancelado manteve autorizacao';
  END IF;
END $$;
SELECT pg_temp.espera_recusa('bbbbbbbb-0000-0000-0000-000000000001',
  '[{"champions_item_id":"item-a","quantidade":1}]', 'caso 10 (pedido cancelado)');

-- Ninguem alem do sistema le as autorizacoes.
DO $$ BEGIN
  IF has_table_privilege('authenticated', 'public.envio_parcial_autorizacoes', 'insert')
     OR has_table_privilege('authenticated', 'public.envio_parcial_autorizacoes', 'update')
     OR has_table_privilege('authenticated', 'public.envio_parcial_autorizacoes', 'delete')
     OR has_table_privilege('anon', 'public.envio_parcial_autorizacoes', 'select') THEN
    RAISE EXCEPTION 'E382: tabela de autorizacoes exposta ao app';
  END IF;
  IF has_function_privilege('anon', 'public.loggi_guardar_envio_parcial(uuid)', 'execute') THEN
    RAISE EXCEPTION 'E382: tratador exposto ao anon';
  END IF;
END $$;

ROLLBACK;