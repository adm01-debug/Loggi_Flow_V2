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

-- Caso 8: autorizacao inteira (item B 40) e gravada e libera remessa parcial.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('e3820000-0000-0000-0000-000000000007', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-8"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":100},{"champions_item_id":"item-b","quantidade":50}]}'::jsonb),
 ('e3820000-0000-0000-0000-000000000006', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-8","champions_decisao_id":"dec-int"}'::jsonb,
  '{"pedido_numero":"PED-8","assunto":"envio_parcial","decisao":"aprovada","tomada_em":"2026-12-30T12:00:00Z",
    "itens":[{"champions_item_id":"item-b","quantidade":40}]}'::jsonb);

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
  IF (SELECT count(*) FROM public.envio_parcial_autorizacoes WHERE champions_decisao_id = 'dec-int') <> 1 THEN
    RAISE EXCEPTION 'E382 freio: autorizacao inteira deveria gravar 1 item';
  END IF;
  -- Remessa B 40: parcial (40 < 50) mas cabe no autorizado (40): passa.
  v_r := pg_temp.despacha('e3820000-0000-0000-0000-00000000b001',
    '[{"champions_item_id":"item-b","quantidade":40}]');
  IF v_r <> 'passou' THEN
    RAISE EXCEPTION 'E382 freio: parcial autorizado deveria passar, recusou: %', v_r;
  END IF;
END $$;

DO $$ BEGIN RAISE NOTICE 'E382 freio: todos os casos passaram'; END $$;
ROLLBACK;
