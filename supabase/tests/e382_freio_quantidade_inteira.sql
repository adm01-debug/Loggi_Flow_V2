-- E382: quantidade inteira e pedido com item zero visivel.
--
-- Banco descartavel com a estrutura minima montada em e382_estrutura_minima.sql.
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/e382_estrutura_minima.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101060000_e382_freio_quantidade_inteira.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101070000_e382_envio_parcial_autorizado.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101080000_e382_despacho_confere_parcial.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/e382_freio_quantidade_inteira.sql
-- Termina em ROLLBACK.
\set ON_ERROR_STOP on
BEGIN;

DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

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

-- ---------------------------------------------------------------- casos do pedido

-- Caso 1: pedido formalizado com item de quantidade zero -> falha visivel.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000001', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-zero"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":0}]}'::jsonb);
DO $$
DECLARE v_ok boolean; v_motivo text;
BEGIN
  v_ok := public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000001');
  IF v_ok THEN RAISE EXCEPTION 'E382 freio: pedido com item zero deveria falhar'; END IF;
  SELECT motivo INTO v_motivo FROM public.evento_inbox
   WHERE evento_id = 'e3820000-0000-0000-0000-000000000001';
  IF coalesce(v_motivo, '') NOT LIKE 'pedido_formalizado_quantidade_invalida:%' THEN
    RAISE EXCEPTION 'E382 freio: motivo do evento_inbox errado: %', v_motivo;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.evento_publicacao_falha
                  WHERE tipo = 'pedido.formalizado' AND chave_negocio = 'ped-zero'
                    AND motivo LIKE 'pedido_formalizado_quantidade_invalida:%') THEN
    RAISE EXCEPTION 'E382 freio: falha do pedido zero nao ficou visivel';
  END IF;
  IF EXISTS (SELECT 1 FROM public.pedido_itens WHERE pedido_id = 'ped-zero') THEN
    RAISE EXCEPTION 'E382 freio: pedido zero nao deveria gravar total';
  END IF;
END $$;

-- Caso 2: item sem champions_item_id -> falha visivel.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000002', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-sem-id"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"quantidade":5}]}'::jsonb);
DO $$
DECLARE v_ok boolean;
BEGIN
  v_ok := public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000002');
  IF v_ok THEN RAISE EXCEPTION 'E382 freio: pedido com item sem id deveria falhar'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.evento_publicacao_falha
                  WHERE tipo = 'pedido.formalizado' AND chave_negocio = 'ped-sem-id'
                    AND motivo LIKE 'pedido_formalizado_item_sem_id:%') THEN
    RAISE EXCEPTION 'E382 freio: falha do item sem id nao ficou visivel';
  END IF;
END $$;

-- Caso 3: quantidade fracionada no pedido -> falha visivel (nao arredonda).
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000003', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-frac"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":10.5}]}'::jsonb);
DO $$
DECLARE v_ok boolean;
BEGIN
  v_ok := public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000003');
  IF v_ok THEN RAISE EXCEPTION 'E382 freio: pedido com fracao deveria falhar'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.evento_publicacao_falha
                  WHERE tipo = 'pedido.formalizado' AND chave_negocio = 'ped-frac'
                    AND motivo LIKE 'pedido_formalizado_quantidade_fracionada:%') THEN
    RAISE EXCEPTION 'E382 freio: falha do pedido fracionado nao ficou visivel';
  END IF;
END $$;

-- Caso 4: pedido valido grava o total.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000004', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-ok"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":100},{"champions_item_id":"item-b","quantidade":50}]}'::jsonb);
DO $$
BEGIN
  IF NOT public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000004') THEN
    RAISE EXCEPTION 'E382 freio: pedido valido deveria passar';
  END IF;
  IF (SELECT count(*) FROM public.pedido_itens WHERE pedido_id = 'ped-ok') <> 2 THEN
    RAISE EXCEPTION 'E382 freio: pedido valido deveria gravar 2 itens';
  END IF;
END $$;

-- ---------------------------------------------------------------- casos da remessa

INSERT INTO public.entregas (id, champions_pedido_id) VALUES
  ('e3820000-0000-0000-0000-00000000a001', 'ped-ok'),
  ('e3820000-0000-0000-0000-00000000a002', 'ped-ok'),
  ('e3820000-0000-0000-0000-00000000a003', 'ped-ok');

CREATE FUNCTION pg_temp.despacha(p_entrega uuid, p_itens jsonb)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_item jsonb;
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
    RETURN 'passou';
  EXCEPTION WHEN insufficient_privilege THEN
    RETURN SQLERRM;
  END;
END $$;

-- Caso 5: remessa com quantidade fracionada (item A 59.5) e recusada, sem arredondar.
DO $$
DECLARE v_r text;
BEGIN
  v_r := pg_temp.despacha('e3820000-0000-0000-0000-00000000a001',
    '[{"champions_item_id":"item-a","quantidade":59.5}]');
  IF v_r = 'passou' THEN RAISE EXCEPTION 'E382 freio: remessa fracionada deveria recusar'; END IF;
  IF v_r NOT LIKE 'envio_parcial_quantidade_fracionada:%' THEN
    RAISE EXCEPTION 'E382 freio: motivo errado para remessa fracionada: %', v_r;
  END IF;
END $$;

-- Caso 6: 100 do item A (fecha o pedido) + 50 do B sem fracao passa.
DO $$
DECLARE v_r text;
BEGIN
  v_r := pg_temp.despacha('e3820000-0000-0000-0000-00000000a002',
    '[{"champions_item_id":"item-a","quantidade":100},{"champions_item_id":"item-b","quantidade":50}]');
  IF v_r <> 'passou' THEN RAISE EXCEPTION 'E382 freio: remessa completa deveria passar: %', v_r; END IF;
END $$;

-- Caso 6b (achado na conferencia da #1572): o que ja saiu conta mesmo quando
-- uma remessa anterior levou o TOTAL daquele item. Antes a remessa do total
-- ficava de fora da conta e o mesmo total saia de novo (2x10 num pedido de 10).
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000008', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-6b"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":10}]}'::jsonb);
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
  ('e3820000-0000-0000-0000-00000000c001', 'ped-6b'),
  ('e3820000-0000-0000-0000-00000000c002', 'ped-6b');
DO $$
DECLARE v_r text;
BEGIN
  IF NOT public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000008') THEN
    RAISE EXCEPTION 'E382 freio: formalizado do ped-6b deveria passar';
  END IF;
  v_r := pg_temp.despacha('e3820000-0000-0000-0000-00000000c001',
    '[{"champions_item_id":"item-a","quantidade":10}]');
  IF v_r <> 'passou' THEN
    RAISE EXCEPTION 'E382 freio: remessa que fecha o pedido deveria passar: %', v_r;
  END IF;
  v_r := pg_temp.despacha('e3820000-0000-0000-0000-00000000c002',
    '[{"champions_item_id":"item-a","quantidade":10}]');
  IF v_r = 'passou' THEN
    RAISE EXCEPTION 'E382 freio: segunda remessa do total deveria recusar (pedido ja fechado)';
  END IF;
END $$;

-- Caso 6c (achado na conferencia da #1572): remessa que deixa item do pedido
-- para tras nao pode sair como completa.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000009', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-6c"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":10},{"champions_item_id":"item-b","quantidade":5}]}'::jsonb);
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
  ('e3820000-0000-0000-0000-00000000d001', 'ped-6c');
DO $$
DECLARE v_r text;
BEGIN
  IF NOT public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000009') THEN
    RAISE EXCEPTION 'E382 freio: formalizado do ped-6c deveria passar';
  END IF;
  -- item-a completo, item-b nada: o pedido nao fecha, entao e parcial e
  -- precisa caber no autorizado (contrato E382, secao 4). Sem autorizacao,
  -- recusa e diz qual item e quanto falta autorizar (item-a: 10).
  v_r := pg_temp.despacha('e3820000-0000-0000-0000-00000000d001',
    '[{"champions_item_id":"item-a","quantidade":10}]');
  IF v_r = 'passou' THEN
    RAISE EXCEPTION 'E382 freio: remessa sem um dos itens do pedido deveria recusar';
  END IF;
  IF v_r NOT LIKE '%item-a%faltam 10%' THEN
    RAISE EXCEPTION 'E382 freio: recusa sem o item e quanto falta autorizar: %', v_r;
  END IF;
END $$;

-- Caso 6d (achado na conferencia da #1572): pedido cancelado marca os itens
-- (sem apagar) e o item cancelado nao conta mais como falta.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000010', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-6d"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":10},{"champions_item_id":"item-b","quantidade":5}]}'::jsonb),
 ('e3820000-0000-0000-0000-000000000011', 'pedido.cancelado@1',
  '{"champions_pedido_id":"ped-6d"}'::jsonb,
  '{"assunto":"cancelado"}'::jsonb);
DO $$
BEGIN
  IF NOT public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000010') THEN
    RAISE EXCEPTION 'E382 freio: formalizado do ped-6d deveria passar';
  END IF;
  IF NOT public.loggi_cancelar_envio_parcial('e3820000-0000-0000-0000-000000000011') THEN
    RAISE EXCEPTION 'E382 freio: cancelamento do ped-6d deveria passar';
  END IF;
  IF (SELECT count(*) FROM public.pedido_itens WHERE pedido_id = 'ped-6d') <> 2 THEN
    RAISE EXCEPTION 'E382 freio: pedido cancelado nao pode apagar item';
  END IF;
  IF (SELECT count(*) FROM public.pedido_itens
       WHERE pedido_id = 'ped-6d' AND cancelado_em IS NOT NULL) <> 2 THEN
    RAISE EXCEPTION 'E382 freio: pedido cancelado deveria marcar cancelado_em nos itens';
  END IF;
END $$;

-- Caso 6e (achado na conferencia da #1572): a prova da fracao nao pode ser
-- arredondada ('0.5' saia '1' no to_char).
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000012', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-6e"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":10}]}'::jsonb);
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
  ('e3820000-0000-0000-0000-00000000e001', 'ped-6e');
DO $$
DECLARE v_conf jsonb;
BEGIN
  IF NOT public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000012') THEN
    RAISE EXCEPTION 'E382 freio: formalizado do ped-6e deveria passar';
  END IF;
  INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
  VALUES ('e3820000-0000-0000-0000-00000000e001', 'item-a', 0.5);
  v_conf := public.loggi_conferir_envio_parcial('e3820000-0000-0000-0000-00000000e001');
  IF (v_conf->'itens'->0->>'fracionado') <> '0.5' THEN
    RAISE EXCEPTION 'E382 freio: prova da fracao errada: %', v_conf->'itens';
  END IF;
END $$;

-- Caso 6f (achado na conferencia da #1572): remessa com item invalido nao
-- grava NADA do pedido (antes o item anterior ao invalido ficava gravado).
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000013', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-6f"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":10},{"champions_item_id":"item-b","quantidade":0}]}'::jsonb);
DO $$
BEGIN
  IF public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000013') THEN
    RAISE EXCEPTION 'E382 freio: pedido com item invalido deveria falhar';
  END IF;
  IF EXISTS (SELECT 1 FROM public.pedido_itens WHERE pedido_id = 'ped-6f') THEN
    RAISE EXCEPTION 'E382 freio: pedido recusado nao pode gravar item nenhum';
  END IF;
END $$;


-- Caso 7: autorizacao com fracao (60.5) e recusada pelo tratador, com falha visivel.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000005', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-ok","champions_decisao_id":"dec-frac"}'::jsonb,
  '{"pedido_numero":"PED-OK","assunto":"envio_parcial","decisao":"aprovada","tomada_em":"2026-12-30T12:00:00Z",
    "itens":[{"champions_item_id":"item-b","quantidade":60.5}]}'::jsonb);
DO $$
DECLARE v_ok boolean;
BEGIN
  v_ok := public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000005');
  IF v_ok THEN RAISE EXCEPTION 'E382 freio: autorizacao fracionada deveria recusar'; END IF;
  -- O tratador registra a falha em evento_publicacao_falha (chave = evento_id).
  IF NOT EXISTS (SELECT 1 FROM public.evento_publicacao_falha
                  WHERE tipo LIKE 'pedido.decisao_tomada%'
                    AND chave_negocio = 'e3820000-0000-0000-0000-000000000005'
                    AND motivo LIKE 'vinculo_falhou: envio_parcial_quantidade_fracionada:%') THEN
    RAISE EXCEPTION 'E382 freio: falha da autorizacao fracionada nao ficou visivel';
  END IF;
  IF EXISTS (SELECT 1 FROM public.envio_parcial_autorizacoes
              WHERE champions_decisao_id = 'dec-frac') THEN
    RAISE EXCEPTION 'E382 freio: autorizacao fracionada nao pode ser gravada';
  END IF;
END $$;


-- Caso 8: autorizacao dos dois itens (A 100, B 50) e remessa parcial autorizada.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000007', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-8"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":100},{"champions_item_id":"item-b","quantidade":50}]}'::jsonb),
 ('e3820000-0000-0000-0000-000000000006', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-8","champions_decisao_id":"dec-int"}'::jsonb,
  '{"pedido_numero":"PED-8","assunto":"envio_parcial","decisao":"aprovada","tomada_em":"2026-12-30T12:00:00Z",
    "itens":[{"champions_item_id":"item-a","quantidade":100},{"champions_item_id":"item-b","quantidade":50}]}'::jsonb);
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
  ('e3820000-0000-0000-0000-00000000b001', 'ped-8');
DO $$
DECLARE v_ok boolean; v_r text;
BEGIN
  IF NOT public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000007') THEN
    RAISE EXCEPTION 'E382 freio: formalizado do ped-8 deveria passar';
  END IF;
  v_ok := public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000006');
  IF NOT v_ok THEN RAISE EXCEPTION 'E382 freio: autorizacao inteira deveria passar'; END IF;
  IF (SELECT count(*) FROM public.envio_parcial_autorizacoes WHERE champions_decisao_id = 'dec-int') <> 2 THEN
    RAISE EXCEPTION 'E382 freio: autorizacao inteira deveria gravar 2 itens';
  END IF;
  -- Remessa A 40 (< 100, parcial): cabe no autorizado de A (100).
  v_r := pg_temp.despacha('e3820000-0000-0000-0000-00000000b001',
    '[{"champions_item_id":"item-a","quantidade":40}]');
  IF v_r <> 'passou' THEN
    RAISE EXCEPTION 'E382 freio: parcial autorizado deveria passar, recusou: %', v_r;
  END IF;
END $$;

-- Caso 9: remessa com pedido e SEM itens nao pode ser despachada.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000014', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-9"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":100}]}'::jsonb);
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
  ('e3820000-0000-0000-0000-00000000f001', 'ped-9');
DO $$
DECLARE v_r text;
BEGIN
  IF NOT public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000014') THEN
    RAISE EXCEPTION 'E382 freio: formalizado do ped-9 deveria passar';
  END IF;
  BEGIN
    UPDATE public.entregas SET status = 'despachado', data_despacho = now()
     WHERE id = 'e3820000-0000-0000-0000-00000000f001';
    v_r := 'passou';
  EXCEPTION WHEN insufficient_privilege THEN
    v_r := SQLERRM;
  END;
  IF v_r = 'passou' THEN
    RAISE EXCEPTION 'E382 freio: remessa com pedido e sem itens nao pode ser despachada';
  END IF;
  IF v_r NOT LIKE '%remessa sem itens%' THEN
    RAISE EXCEPTION 'E382 freio: motivo errado para remessa sem itens: %', v_r;
  END IF;
END $$;

-- Caso 10: vincular pedido a uma remessa JA despachada tambem e conferido.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000015', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-10"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":100}]}'::jsonb);
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
  ('e3820000-0000-0000-0000-0000001a0001', 'ped-10'),
  ('e3820000-0000-0000-0000-0000001a0002', NULL);
DO $$
DECLARE v_r text;
BEGIN
  IF NOT public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000015') THEN
    RAISE EXCEPTION 'E382 freio: formalizado do ped-10 deveria passar';
  END IF;
  -- a remessa 1 leva 40 (parcial autorizada) e fecha o estado despachado
  INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
   ('e3820000-0000-0000-0000-000000000016', 'pedido.decisao_tomada@1',
    '{"champions_pedido_id":"ped-10","champions_decisao_id":"dec-10"}'::jsonb,
    '{"pedido_numero":"PED-10","assunto":"envio_parcial","decisao":"aprovada","tomada_em":"2026-12-30T12:00:00Z",
      "itens":[{"champions_item_id":"item-a","quantidade":40}]}'::jsonb);
  IF NOT public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000016') THEN
    RAISE EXCEPTION 'E382 freio: autorizacao do ped-10 deveria passar';
  END IF;
  v_r := pg_temp.despacha('e3820000-0000-0000-0000-0000001a0001',
    '[{"champions_item_id":"item-a","quantidade":40}]');
  IF v_r <> 'passou' THEN
    RAISE EXCEPTION 'E382 freio: parcial autorizado do ped-10 deveria passar: %', v_r;
  END IF;
  -- remessa 2 sai SEM pedido (sem itens vinculados a pedido nenhum) e ja despachada
  INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
  VALUES ('e3820000-0000-0000-0000-0000001a0002', 'item-a', 80);
  UPDATE public.entregas SET status = 'despachado', data_despacho = now()
   WHERE id = 'e3820000-0000-0000-0000-0000001a0002';
  -- agora vinculam o pedido a ela: 80 > 40 autorizados -> tem de recusar
  BEGIN
    UPDATE public.entregas SET champions_pedido_id = 'ped-10'
     WHERE id = 'e3820000-0000-0000-0000-0000001a0002';
    v_r := 'passou';
  EXCEPTION WHEN insufficient_privilege THEN
    v_r := SQLERRM;
  END;
  IF v_r = 'passou' THEN
    RAISE EXCEPTION 'E382 freio: vincular pedido depois do despacho acima do autorizado tem de recusar';
  END IF;
  IF v_r NOT LIKE 'envio_parcial%' THEN
    RAISE EXCEPTION 'E382 freio: motivo errado ao vincular pedido: %', v_r;
  END IF;
END $$;

-- Caso 11: aviso de pedido alterado sem tratador registra sem_tratador, nao da
-- erro, e o proximo aviso da fila continua sendo processado.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000017', 'pedido.alterado@1',
  '{"champions_pedido_id":"ped-11"}'::jsonb, '{}'::jsonb),
 ('e3820000-0000-0000-0000-000000000018', 'nf.autorizada@1',
  '{"champions_pedido_id":"ped-11"}'::jsonb, '{}'::jsonb);
DO $$
DECLARE v_ok boolean; v_falha integer; v_prox boolean;
BEGIN
  IF to_regprocedure('public.loggi_aplicar_pedido_alterado(uuid)') IS NOT NULL THEN
    IF current_setting('e382.teste_tratador', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'E382 freio: o ambiente do caso 11 ja tem loggi_aplicar_pedido_alterado(uuid)';
    END IF;
  END IF;
  v_ok := public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000017');
  IF v_ok IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'E382 freio: pedido.alterado sem tratador nao pode retornar true';
  END IF;
  SELECT count(*) INTO v_falha FROM public.evento_publicacao_falha f
   WHERE f.chave_negocio = 'e3820000-0000-0000-0000-000000000017'
     AND f.motivo = 'sem_tratador: loggi_aplicar_pedido_alterado(uuid) nao existe';
  IF v_falha <> 1 THEN
    RAISE EXCEPTION 'E382 freio: pedido.alterado sem tratador deveria registrar sem_tratador (achou %)', v_falha;
  END IF;
  SELECT count(*) INTO v_falha FROM public.evento_publicacao_falha f
   WHERE f.chave_negocio = 'e3820000-0000-0000-0000-000000000017'
     AND f.motivo LIKE 'vinculo_falhou%';
  IF v_falha <> 0 THEN
    RAISE EXCEPTION 'E382 freio: pedido.alterado sem tratador nao pode cair no erro de vinculo';
  END IF;
  v_prox := public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000018');
  IF v_prox IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'E382 freio: o aviso seguinte da fila deveria ser processado';
  END IF;
  IF (SELECT processado_em FROM public.evento_inbox WHERE evento_id = 'e3820000-0000-0000-0000-000000000018') IS NULL THEN
    RAISE EXCEPTION 'E382 freio: o aviso seguinte deveria ficar marcado como processado';
  END IF;
END $$;

-- Caso 12: existindo o tratador, ele e chamado uma vez pelo pedido alterado.
-- O tratador de mentira so existe no teste (e so quando o caso 11 ja passou sem ele).
CREATE OR REPLACE FUNCTION public.e382_stub_pedido_alterado(p_evento_id uuid) RETURNS boolean
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO pg_temp.e382_tratador_chamadas(evento_id) VALUES (p_evento_id);
  RETURN true;
END $$;
CREATE TEMP TABLE IF NOT EXISTS e382_tratador_chamadas (evento_id uuid);
CREATE OR REPLACE FUNCTION public.loggi_aplicar_pedido_alterado(p_evento_id uuid) RETURNS boolean
LANGUAGE plpgsql AS $$ BEGIN RETURN public.e382_stub_pedido_alterado(p_evento_id); END $$;
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000019', 'pedido.alterado@1',
  '{"champions_pedido_id":"ped-12"}'::jsonb, '{}'::jsonb);
DO $$
DECLARE v_ok boolean; v_n integer;
BEGIN
  v_ok := public.loggi_processar_inbox('e3820000-0000-0000-0000-000000000019');
  IF v_ok IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'E382 freio: pedido.alterado com tratador deveria retornar true';
  END IF;
  SELECT count(*) INTO v_n FROM pg_temp.e382_tratador_chamadas;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'E382 freio: tratador de mentira deveria ser chamado uma vez (foi %)', v_n;
  END IF;
  IF (SELECT processado_em FROM public.evento_inbox WHERE evento_id = 'e3820000-0000-0000-0000-000000000019') IS NULL THEN
    RAISE EXCEPTION 'E382 freio: pedido.alterado com tratador deveria ficar processado';
  END IF;
END $$;

DO $$ BEGIN RAISE NOTICE 'E382 freio: todos os casos passaram'; END $$;
ROLLBACK;
