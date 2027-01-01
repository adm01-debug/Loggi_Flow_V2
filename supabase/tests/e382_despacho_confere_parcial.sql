-- E382 (correcao): despacho confere o envio parcial contra o total do pedido.
--
-- Roda em banco descartavel, com a estrutura real montada aqui. NAO roda em
-- producao (grava). O teste termina em COMMIT de proposito: a conferencia do
-- caso 10 roda no gatilho de publicacao, e excecao dentro de gatilho AFTER
-- desfaz a instrucao anterior do bloco - em transacao aberta o dado do proprio
-- teste sumiria e o resultado viraria falso negativo. O banco e apagado depois.
--
--   URL=$(pg-descartavel subir --horas 1 | grep -oE 'postgres(ql)?://[^ ]+')
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/e382_estrutura_minima.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101060000_e382_freio_quantidade_inteira.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101070000_e382_envio_parcial_autorizado.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101080000_e382_despacho_confere_parcial.sql
--   psql -X "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/e382_despacho_confere_parcial.sql
\set ON_ERROR_STOP on

DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Colunas e ajuda que a producao tem e a estrutura minima nao precisou.
-- Precisam existir ANTES das migrations: a 0107 cria o gatilho
-- tr_eventos_loggi_entrega sobre status, champions_pedido_id e
-- data_entrega_efetiva, e a funcao do ar le data_despacho, nf_remessa,
-- codigo_rastreamento, comprovante_entrega_url, recebedor e finance_nf_id.
CREATE TABLE IF NOT EXISTS public.user_roles (user_id uuid, role text);
CREATE TABLE IF NOT EXISTS public.profiles (id uuid PRIMARY KEY, cargo text);
ALTER TABLE public.entregas
  ADD COLUMN IF NOT EXISTS status text,
  ADD COLUMN IF NOT EXISTS data_despacho timestamptz,
  ADD COLUMN IF NOT EXISTS data_entrega_efetiva timestamptz,
  ADD COLUMN IF NOT EXISTS nf_remessa text,
  ADD COLUMN IF NOT EXISTS codigo_rastreamento text,
  ADD COLUMN IF NOT EXISTS comprovante_entrega_url text,
  ADD COLUMN IF NOT EXISTS recebedor text,
  ADD COLUMN IF NOT EXISTS transportadora_id uuid,
  ADD COLUMN IF NOT EXISTS finance_nf_id uuid,
  ADD COLUMN IF NOT EXISTS despacho_limite date,
  ADD COLUMN IF NOT EXISTS despacho_limite_motivo text,
  ADD COLUMN IF NOT EXISTS despacho_limite_confirmado_em timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE TABLE IF NOT EXISTS public.transportadoras (id uuid PRIMARY KEY, nome_fantasia text);
CREATE TABLE IF NOT EXISTS public.evento_publicacao_falha (
  id bigserial PRIMARY KEY, tipo text, chave text, motivo text, criado_em timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.outbox (tipo text, chave_unica text);
-- loggi_entrega_total: corpo real (boolean) mora em e382_estrutura_minima.sql; o stub
-- jsonb obsoleto saiu (assinatura nunca existiu no ar).

CREATE OR REPLACE FUNCTION public.eventos_publicar(
  p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave text, p_versao int
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  -- registra o fato na outbox (como a publicacao real faz) para o teste contar
  INSERT INTO public.outbox (tipo, chave_unica) VALUES (p_tipo, p_chave);
END $$;

-- A partir daqui o teste NAO define eventos_loggi_entrega: e a funcao REAL
-- instalada por 20270101070000 que roda nos gatilhos (corpo do ar + trava).
-- O stub de eventos_publicar acima grava cada publicacao na outbox, para o
-- teste contar pedido.despachado / pedido.entregue.
-- ---------------------------------------------------------------------------
-- Cada cenario usa um pedido proprio. O pedido fecha quando a soma do que ja
-- saiu mais a remessa iguala o total; depois dessa remessa qualquer outra e
-- excedente. Por isso o "completo aceita" nao pode dividir pedido com os
-- casos parciais (foi o que deixou o teste antigo falso positivo).
-- ---------------------------------------------------------------------------
-- Cenario 1 (completo): ped-completo A = 100, B = 50, remessa 1 fecha.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'pedido.formalizado@2',
   '{"champions_pedido_id":"ped-completo"}'::jsonb,
   '{"assunto":"formalizado","itens":[
      {"champions_item_id":"item-a","quantidade":100},
      {"champions_item_id":"item-b","quantidade":50}]}'::jsonb);

DO $$
BEGIN
  IF NOT public.loggi_processar_inbox('11111111-1111-4111-8111-111111111101') THEN
    RAISE EXCEPTION 'E382: pedido.formalizado sem tratador';
  END IF;
  IF (SELECT count(*) FROM public.pedido_itens WHERE pedido_id = 'ped-completo') <> 2 THEN
    RAISE EXCEPTION 'E382: total do pedido nao gravado';
  END IF;
  IF (SELECT quantidade FROM public.pedido_itens WHERE pedido_id = 'ped-completo' AND champions_item_id = 'item-a') <> 100 THEN
    RAISE EXCEPTION 'E382: quantidade do item A errada';
  END IF;
END $$;

-- Cenario 1: pedido ped-completo, so a remessa 1.
INSERT INTO public.entregas (id, champions_pedido_id, nf_remessa) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'ped-completo', 'NF-1');

-- Cenario 2 (parcial): ped-parcial A = 100, B = 50. Remessas 2..5 sao deste
-- pedido e saem em sequencia: 2 (A60 parcial), 3 (A60+B999 recusa), 4 (A40
-- fecha), 5 (A40 sobra, fica para o caso "duas remessas").
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
  ('11111111-1111-4111-8111-111111111107', 'pedido.formalizado@2',
   '{"champions_pedido_id":"ped-parcial"}'::jsonb,
   '{"assunto":"formalizado","itens":[
      {"champions_item_id":"item-a","quantidade":100},
      {"champions_item_id":"item-b","quantidade":50}]}'::jsonb);
SELECT public.loggi_processar_inbox('11111111-1111-4111-8111-111111111107');

INSERT INTO public.entregas (id, champions_pedido_id, nf_remessa) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000002', 'ped-parcial', 'NF-2'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'ped-parcial', 'NF-3'),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'ped-parcial', 'NF-4'),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'ped-parcial', 'NF-5'),
  ('cccccccc-0000-0000-0000-000000000001', NULL, 'NF-6');

CREATE FUNCTION pg_temp.conta_itens(p_entrega uuid) RETURNS integer LANGUAGE sql AS
$$ SELECT count(*)::integer FROM public.entrega_itens WHERE entrega_id = p_entrega $$;

CREATE FUNCTION pg_temp.situacao(p_entrega uuid) RETURNS text LANGUAGE sql AS
$$ SELECT status FROM public.entregas WHERE id = p_entrega $$;

-- Completo aceita: A 100 + B 50 fecham o pedido sem nenhuma autorizacao.
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'item-a', 100),
       ('aaaaaaaa-0000-0000-0000-000000000001', 'item-b', 50);
SELECT public.loggi_confirmar_despacho('aaaaaaaa-0000-0000-0000-000000000001', current_date);

DO $$ BEGIN
  IF jsonb_array_length(public.loggi_conferir_envio_parcial('aaaaaaaa-0000-0000-0000-000000000001')->'itens') <> 0
     OR NOT (public.loggi_conferir_envio_parcial('aaaaaaaa-0000-0000-0000-000000000001')->>'completo')::boolean THEN
    RAISE EXCEPTION 'E382 completo: pedido completo foi tratado como parcial: %',
      public.loggi_conferir_envio_parcial('aaaaaaaa-0000-0000-0000-000000000001');
  END IF;
END $$;

-- O despacho pelo status tambem passa (e o caminho do operador na tela).
UPDATE public.entregas
   SET status = 'despachado', data_despacho = now()
 WHERE id = 'aaaaaaaa-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF (SELECT s.status FROM public.entregas s WHERE s.id = 'aaaaaaaa-0000-0000-0000-000000000001') <> 'despachado' THEN
    RAISE EXCEPTION 'E382 completo: pedido completo nao despachou pelo status';
  END IF;
END $$;

-- Parcial sem autorizacao recusa.
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('aaaaaaaa-0000-0000-0000-000000000002', 'item-a', 60);
DO $$ BEGIN
  BEGIN
    -- dentro do DO: a leitura de entregas nao pode passar por pg_temp, que
    -- nao existe no escopo da subconsulta do gatilho
    UPDATE public.entregas
       SET status = 'despachado', data_despacho = now()
     WHERE id = 'aaaaaaaa-0000-0000-0000-000000000002';
    RAISE EXCEPTION 'E382 parcial sem autorizacao: despachou pelo status';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE 'envio_parcial_%' OR position('item-a' in SQLERRM) = 0 THEN
      RAISE EXCEPTION 'E382 parcial sem autorizacao: motivo errado: %', SQLERRM;
    END IF;
  END;
END $$;
DO $$ BEGIN
  BEGIN
    PERFORM public.loggi_confirmar_despacho('aaaaaaaa-0000-0000-0000-000000000002', current_date);
    RAISE EXCEPTION 'E382 parcial sem autorizacao: a RPC do operador aceitou';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- Autoriza A 60 (o que ja saiu) e B 10.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
  ('11111111-1111-4111-8111-111111111102', 'pedido.decisao_tomada@1',
   '{"champions_pedido_id":"ped-parcial","champions_decisao_id":"dec-1"}'::jsonb,
   '{"assunto":"envio_parcial","decisao":"aprovada","itens":[
      {"champions_item_id":"item-a","quantidade":60},
      {"champions_item_id":"item-b","quantidade":10}]}'::jsonb);
SELECT public.loggi_processar_inbox('11111111-1111-4111-8111-111111111102');

-- Item B recusa, mesmo com o A ja autorizado e o A coberto: e o defeito que a
-- versao primeira deixou passar (o continue com autorizado = 0).
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('aaaaaaaa-0000-0000-0000-000000000003', 'item-a', 0.0001);
DELETE FROM public.entrega_itens WHERE entrega_id = 'aaaaaaaa-0000-0000-0000-000000000003';
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('aaaaaaaa-0000-0000-0000-000000000003', 'item-a', 60),
       ('aaaaaaaa-0000-0000-0000-000000000003', 'item-b', 999);
DO $$ BEGIN
  BEGIN
    PERFORM public.loggi_confirmar_despacho('aaaaaaaa-0000-0000-0000-000000000003', current_date);
    RAISE EXCEPTION 'E382 item B: remessa com B acima do autorizado passou';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE '%item-b%' THEN
      RAISE EXCEPTION 'E382 item B: mensagem sem o item e quanto falta: %', SQLERRM;
    END IF;
  END;
  BEGIN
    UPDATE public.entregas SET status = 'despachado', data_despacho = now()
     WHERE id = 'aaaaaaaa-0000-0000-0000-000000000003';
    RAISE EXCEPTION 'E382 item B: despachou pelo status';
  EXCEPTION WHEN insufficient_privilege THEN
    IF position('item-b' in SQLERRM) = 0 THEN
      RAISE EXCEPTION 'E382 item B: recusou sem acusar o item: %', SQLERRM;
    END IF;
  END;
END $$;

-- Remessa 3: A 40 (60 + 40 = 100) e B 10. A fecha o pedido, mas nao ha
-- autorizacao para a parte de A que leva (0 + 40 contra 60 autorizados); B 10
-- cabe no autorizado. Recusa e acusa o item.
DELETE FROM public.entrega_itens
 WHERE entrega_id = 'aaaaaaaa-0000-0000-0000-000000000003';
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('aaaaaaaa-0000-0000-0000-000000000003', 'item-a', 40),
       ('aaaaaaaa-0000-0000-0000-000000000003', 'item-b', 10);
DO $$ BEGIN
  BEGIN
    PERFORM public.loggi_confirmar_despacho('aaaaaaaa-0000-0000-0000-000000000003', current_date);
    RAISE EXCEPTION 'E382 remessa 3: A 40 acima do autorizado passou';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE '%item-a%' AND SQLERRM NOT LIKE '%item-b%' THEN
      RAISE EXCEPTION 'E382 remessa 3: mensagem sem o item: %', SQLERRM;
    END IF;
  END;
END $$;

-- Remessa 3 que completa o pedido: A 40 (60 + 40 = 100) e B 50 (o que o pedido
-- deve de B; o autorizado de B e 10, os outros 40 sao o resto que fecha o
-- pedido). Aceita, porque o resto que fecha o pedido nao exige autorizacao.
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('aaaaaaaa-0000-0000-0000-000000000003', 'item-b', 50)
ON CONFLICT (entrega_id, champions_item_id) DO UPDATE SET quantidade = excluded.quantidade;
SELECT public.loggi_confirmar_despacho('aaaaaaaa-0000-0000-0000-000000000003', current_date);
UPDATE public.entregas SET status = 'despachado', data_despacho = now()
 WHERE id = 'aaaaaaaa-0000-0000-0000-000000000003';

-- Remessa 4 so com B 40: o pedido ja fechou na remessa 3 (A 100, B 50), entao
-- B 40 passa do total e recusa.
DELETE FROM public.entrega_itens
 WHERE entrega_id = 'aaaaaaaa-0000-0000-0000-000000000004';
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('aaaaaaaa-0000-0000-0000-000000000004', 'item-b', 40);
DO $$ BEGIN
  BEGIN
    PERFORM public.loggi_confirmar_despacho('aaaaaaaa-0000-0000-0000-000000000004', current_date);
    RAISE EXCEPTION 'E382 remessa 4: pedido nao fechou e a remessa passou';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE '%item-b%faltam 40%' THEN
      RAISE EXCEPTION 'E382 remessa 4: mensagem com a conta errada: %', SQLERRM;
    END IF;
  END;
END $$;

-- Remessa que passa do que resta recusa e a mensagem diz o que falta.
INSERT INTO public.entregas (id, champions_pedido_id, nf_remessa)
VALUES ('aaaaaaaa-0000-0000-0000-000000000009', 'ped-excedente', 'NF-9');
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
  ('11111111-1111-4111-8111-111111111109', 'pedido.formalizado@2',
   '{"champions_pedido_id":"ped-excedente"}'::jsonb,
   '{"assunto":"formalizado","itens":[
      {"champions_item_id":"item-z","quantidade":100}]}'::jsonb);
SELECT public.loggi_processar_inbox('11111111-1111-4111-8111-111111111109');
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('aaaaaaaa-0000-0000-0000-000000000009', 'item-z', 130);
DO $$ BEGIN
  BEGIN
    PERFORM public.loggi_travar_parcial_sem_autorizacao('aaaaaaaa-0000-0000-0000-000000000009');
    RAISE EXCEPTION 'E382 excedente: 30 de Z acima do total passou';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE '%faltam 30%' THEN
      RAISE EXCEPTION 'E382 excedente: mensagem com a conta errada: %', SQLERRM;
    END IF;
  END;
END $$;

-- Sem total do pedido: recusa com mensagem propria.
INSERT INTO public.entregas (id, champions_pedido_id, nf_remessa)
VALUES ('dddddddd-0000-0000-0000-000000000001', 'ped-sem-total', 'NF-7');
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
  ('11111111-1111-4111-8111-111111111103', 'pedido.decisao_tomada@1',
   '{"champions_pedido_id":"ped-sem-total","champions_decisao_id":"dec-2"}'::jsonb,
   '{"assunto":"envio_parcial","decisao":"aprovada","itens":[
      {"champions_item_id":"item-x","quantidade":500}]}'::jsonb);
SELECT public.loggi_processar_inbox('11111111-1111-4111-8111-111111111103');
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('dddddddd-0000-0000-0000-000000000001', 'item-x', 10);
DO $$ BEGIN
  BEGIN
    PERFORM public.loggi_travar_parcial_sem_autorizacao('dddddddd-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'E382 sem total: aceitou remessa sem saber o total do pedido';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE 'envio_parcial_sem_total_do_pedido%' THEN
      RAISE EXCEPTION 'E382 sem total: mensagem errada: %', SQLERRM;
    END IF;
  END;
END $$;

-- Remessa sem elo ao Champions passa (nao ha o que comparar).
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('cccccccc-0000-0000-0000-000000000001', 'item-a', 5);
SELECT public.loggi_confirmar_despacho('cccccccc-0000-0000-0000-000000000001', current_date);

-- pedido.alterado reduz o total: a autorizacao vale o menor.
DROP FUNCTION IF EXISTS public.loggi_aplicar_pedido_alterado(uuid);
CREATE OR REPLACE FUNCTION public.loggi_aplicar_pedido_alterado(p_evento_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
declare
  v_ids jsonb; v_pedido text; v_item jsonb;
begin
  select i.ids into v_ids from public.evento_inbox i where i.evento_id = p_evento_id;
  v_pedido := v_ids->>'champions_pedido_id';
  if v_pedido is null then return false; end if;
  for v_item in select * from jsonb_array_elements(
    (select i.dados->'itens' from public.evento_inbox i where i.evento_id = p_evento_id)
  ) loop
    update public.pedido_itens
       set quantidade = (v_item->>'quantidade')::integer, alterado_em = now(), updated_at = now()
     where pedido_id = v_pedido and champions_item_id = v_item->>'champions_item_id';
    update public.envio_parcial_autorizacoes
       set pedido_alterado_em = now()
     where champions_pedido_id = v_pedido
       and champions_item_id = v_item->>'champions_item_id';
  end loop;
  return true;
end $$;
GRANT EXECUTE ON FUNCTION public.loggi_aplicar_pedido_alterado(uuid) TO service_role;

INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
  ('11111111-1111-4111-8111-111111111104', 'pedido.alterado@1',
   '{"champions_pedido_id":"ped-parcial"}'::jsonb,
   '{"itens":[{"champions_item_id":"item-b","quantidade":5}]}'::jsonb);
DO $$ BEGIN
  IF NOT public.loggi_processar_inbox('11111111-1111-4111-8111-111111111104') THEN
    RAISE EXCEPTION 'E382 alterado: pedido.alterado sem tratador';
  END IF;
END $$;
DO $$ BEGIN
  UPDATE public.entregas SET status = NULL WHERE id = 'aaaaaaaa-0000-0000-0000-000000000003';
  BEGIN
    PERFORM public.loggi_travar_parcial_sem_autorizacao('aaaaaaaa-0000-0000-0000-000000000003');
    RAISE EXCEPTION 'E382 alterado: B 40 passou com total reduzido para 5';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- A leitura da tabela nova e por papel, como na E123.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'public' AND tablename IN ('pedido_itens', 'envio_parcial_autorizacoes')
                AND coalesce(qual, '') = 'true') THEN
    RAISE EXCEPTION 'E382: tabela nova aberta para qualquer logado';
  END IF;
  IF has_table_privilege('anon', 'public.pedido_itens', 'select')
     OR has_table_privilege('authenticated', 'public.pedido_itens', 'insert') THEN
    RAISE EXCEPTION 'E382: pedido_itens exposta ao app';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Publicacao (recado 10797): a funcao reescrita nao pode perder o fato.
-- Entrega despachada publica 1 pedido.despachado; entregue publica 1
-- pedido.entregue; repetir nao duplica; parcial sem autorizacao recusa.
-- ---------------------------------------------------------------------------
INSERT INTO public.transportadoras (id, nome_fantasia)
VALUES ('bbbbbbbb-0000-0000-0000-000000000001', 'Transportadora Teste')
ON CONFLICT DO NOTHING;

INSERT INTO public.entregas (id, champions_pedido_id, nf_remessa, transportadora_id, codigo_rastreamento)
VALUES ('eeeeeeee-0000-0000-0000-000000000001', 'ped-pub', 'NF-PUB', 'bbbbbbbb-0000-0000-0000-000000000001', 'RST-PUB');
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
  ('11111111-1111-4111-8111-111111111105', 'pedido.formalizado@2',
   '{"champions_pedido_id":"ped-pub"}'::jsonb,
   '{"assunto":"formalizado","itens":[{"champions_item_id":"item-p","quantidade":10}]}'::jsonb);
SELECT public.loggi_processar_inbox('11111111-1111-4111-8111-111111111105');

INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('eeeeeeee-0000-0000-0000-000000000001', 'item-p', 10);
UPDATE public.entregas
   SET status = 'despachado', data_despacho = now()
 WHERE id = 'eeeeeeee-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF (SELECT count(*) FROM public.outbox WHERE tipo = 'pedido.despachado'
        AND chave_unica LIKE 'pedido:ped-pub:remessa:%') <> 1 THEN
    RAISE EXCEPTION 'E382 publicacao: despacho nao publicou 1 pedido.despachado';
  END IF;
END $$;
-- repetir o despacho (mesmo status) nao duplica
UPDATE public.entregas
   SET status = 'despachado', data_despacho = now()
 WHERE id = 'eeeeeeee-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF (SELECT count(*) FROM public.outbox WHERE tipo = 'pedido.despachado'
        AND chave_unica LIKE 'pedido:ped-pub:remessa:%') <> 1 THEN
    RAISE EXCEPTION 'E382 publicacao: repetir o despacho duplicou pedido.despachado';
  END IF;
END $$;

-- entregue com data real publica 1 pedido.entregue, e repetir nao duplica
UPDATE public.entregas
   SET status = 'entregue', data_entrega_efetiva = now()
 WHERE id = 'eeeeeeee-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF (SELECT count(*) FROM public.outbox WHERE tipo = 'pedido.entregue'
        AND chave_unica LIKE 'pedido:ped-pub:remessa:%') <> 1 THEN
    RAISE EXCEPTION 'E382 publicacao: entrega nao publicou 1 pedido.entregue';
  END IF;
END $$;
UPDATE public.entregas
   SET status = 'entregue', data_entrega_efetiva = now()
 WHERE id = 'eeeeeeee-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF (SELECT count(*) FROM public.outbox WHERE tipo = 'pedido.entregue'
        AND chave_unica LIKE 'pedido:ped-pub:remessa:%') <> 1 THEN
    RAISE EXCEPTION 'E382 publicacao: repetir a entrega duplicou pedido.entregue';
  END IF;
END $$;

-- parcial sem autorizacao recusa e NAO publica nada
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
  ('11111111-1111-4111-8111-111111111106', 'pedido.formalizado@2',
   '{"champions_pedido_id":"ped-pub2"}'::jsonb,
   '{"assunto":"formalizado","itens":[{"champions_item_id":"item-q","quantidade":10}]}'::jsonb);
SELECT public.loggi_processar_inbox('11111111-1111-4111-8111-111111111106');
INSERT INTO public.entregas (id, champions_pedido_id, nf_remessa)
VALUES ('eeeeeeee-0000-0000-0000-000000000002', 'ped-pub2', 'NF-PUB2');
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade)
VALUES ('eeeeeeee-0000-0000-0000-000000000002', 'item-q', 4);
DO $$ BEGIN
  BEGIN
    UPDATE public.entregas SET status = 'despachado', data_despacho = now()
     WHERE id = 'eeeeeeee-0000-0000-0000-000000000002';
    RAISE EXCEPTION 'E382 publicacao: parcial sem autorizacao despachou';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF EXISTS (SELECT 1 FROM public.outbox WHERE chave_unica LIKE 'pedido:ped-pub2:remessa:%') THEN
    RAISE EXCEPTION 'E382 publicacao: parcial recusado ainda assim publicou fato';
  END IF;
END $$;

SELECT 'E382 correcao: todos os casos passaram' AS resultado;