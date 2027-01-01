-- E710: os casos da ordem do coordenador (ORDENS/Loggi_Flow_V2/E710.md secao 5).
-- Roda depois de e710_estrutura_minima.sql e da migration 20261231070000.
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users (id) VALUES
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');
INSERT INTO public.profiles (id, papel) VALUES
  ('11111111-1111-1111-1111-111111111111','admin'),
  ('22222222-2222-2222-2222-222222222222','user'),
  ('33333333-3333-3333-3333-333333333333','visitante');
INSERT INTO public.clientes (id, razao_social) VALUES ('cccccccc-0000-0000-0000-000000000001','Cliente de Teste Ltda');

CREATE TABLE public.e710_resultado (caso text, esperado text, obtido text);

-- Vazio: sem evento e sem entrega, a rotina termina sem erro e nao abre tarefa.
DO $$
DECLARE r jsonb; n int;
BEGIN
  r := public.tarefas_logistica_sincronizar(200);
  SELECT count(*) INTO n FROM public.tarefas_logistica;
  INSERT INTO public.e710_resultado VALUES ('Vazio: rotina sem pedido elegivel','0 tarefas, sem erro',
    r::text || ' / tarefas=' || n);
END $$;

-- Normal 1: cliente aprovou (pedido.aprovado) -> 1 tarefa da Logistica, prazo 8 h uteis.
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('eeeeeeee-0000-0000-0000-000000000001','pedido.aprovado',
  '{"champions_pedido_id":"P-710-1","champions_remessa_id":"1"}',
  '{"cliente_nome":"Cliente de Teste Ltda","endereco_entrega":"Rua A, 100","peso_kg":"12.5","volumes":"2","valor_nf":"1500.00"}');
DO $$
DECLARE r jsonb;
BEGIN
  r := public.tarefas_logistica_sincronizar(200);
  INSERT INTO public.e710_resultado values ('Normal 1: pedido aprovado','1 tarefa planejar_frete, prazo 8h, avisos 1',
    (SELECT r::text) || ' / ' || (SELECT format('motivo=%s prazo_horas=%s avisos=%s status=%s',
      motivo, prazo_horas_uteis, avisos, status) FROM public.tarefas_logistica WHERE champions_pedido_id='P-710-1'));
END $$;

-- Repetido 1: roda de novo no mesmo status -> nao duplica.
DO $$
DECLARE r jsonb; n int;
BEGIN
  r := public.tarefas_logistica_sincronizar(200);
  SELECT count(*) INTO n FROM public.tarefas_logistica WHERE champions_pedido_id='P-710-1';
  INSERT INTO public.e710_resultado values ('Repetido: rotina 2x apos aprovar','1 tarefa', r::text || ' / tarefas=' || n);
END $$;

-- Normal 2: entrega pronta para expedir -> mesmo pedido, segunda tarefa de aviso.
INSERT INTO public.entregas (id, champions_pedido_id, cliente_id, status, nf_remessa, endereco_entrega, peso_kg, volumes, valor_nf)
 VALUES ('dddddddd-0000-0000-0000-000000000001','P-710-1','cccccccc-0000-0000-0000-000000000001','pronto_despacho','1','Rua A, 100',12.5,2,1500.00);
DO $$
DECLARE r jsonb;
BEGIN
  r := public.tarefas_logistica_sincronizar(200);
  INSERT INTO public.e710_resultado VALUES ('Normal 2: pronto para expedir','mesma tarefa avisada 2x, prazo 4h',
    r::text || ' / ' || (SELECT string_agg(format('%s=%s/%s', motivo, avisos, prazo_horas_uteis), ' | ') FROM public.tarefas_logistica WHERE champions_pedido_id='P-710-1'));
END $$;

-- Normal 3: despachado conclui a tarefa.
UPDATE public.entregas SET status='despachado' WHERE id='dddddddd-0000-0000-0000-000000000001';
DO $$
DECLARE r jsonb;
BEGIN
  r := public.tarefas_logistica_sincronizar(200);
  INSERT INTO public.e710_resultado VALUES ('Normal 3: despachado','tarefa concluida',
    r::text || ' / ' || (SELECT string_agg(motivo || '=' || status, ' | ') FROM public.tarefas_logistica WHERE champions_pedido_id='P-710-1'));
END $$;

-- Erro: RPC com identificador inexistente recusa e nao grava.
DO $$
DECLARE msg text; antes int; depois int;
BEGIN
  SELECT count(*) INTO antes FROM public.tarefas_logistica;
  PERFORM set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
  BEGIN
    PERFORM public.tarefas_logistica_concluir('99999999-9999-4999-8999-999999999999');
    msg := 'ACEITOU (errado)';
  EXCEPTION WHEN others THEN msg := sqlstate || ' ' || sqlerrm;
  END;
  SELECT count(*) INTO depois FROM public.tarefas_logistica;
  INSERT INTO public.e710_resultado VALUES ('Erro: concluir id inexistente','55000 recusa', msg || ' / linhas ' || antes || '->' || depois);
END $$;

-- Limite 1: pedido aprovado ainda em aguardando_producao (sem entrega criada) -> nasce a tarefa?
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('eeeeeeee-0000-0000-0000-000000000002','pedido.aprovado','{"champions_pedido_id":"P-710-2"}','{"cliente_nome":"Cliente de Teste Ltda"}');
DO $$
DECLARE r jsonb; n int;
BEGIN
  r := public.tarefas_logistica_sincronizar(200);
  SELECT count(*) INTO n FROM public.tarefas_logistica WHERE champions_pedido_id='P-710-2';
  INSERT INTO public.e710_resultado VALUES ('Limite 1: aprovado sem entrega criada','1 tarefa', r::text || ' / tarefas=' || n);
END $$;

-- Sem permissao: visitante e logado sem papel nao executam; logado opera.
DO $$
DECLARE msg_vis text; msg_user text; alvo uuid;
BEGIN
  SELECT id INTO alvo FROM public.tarefas_logistica WHERE champions_pedido_id='P-710-2' LIMIT 1;
  PERFORM set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333', true);
  BEGIN
    PERFORM public.tarefas_logistica_concluir(alvo);
    msg_vis := 'ACEITOU (errado)';
  EXCEPTION WHEN others THEN msg_vis := sqlstate || ' ' || left(sqlerrm, 40);
  END;
  PERFORM set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
  BEGIN
    PERFORM public.tarefas_logistica_concluir(alvo, 'planejado no teste');
    msg_user := 'concluiu (esperado)';
  EXCEPTION WHEN others THEN msg_user := sqlstate || ' ' || left(sqlerrm, 40);
  END;
  INSERT INTO public.e710_resultado VALUES ('Sem permissao: visitante x logado','visitante 42501, logado conclui', 'visitante: ' || msg_vis || ' / logado: ' || msg_user);
END $$;

DO $$
BEGIN
  INSERT INTO public.e710_resultado VALUES ('Prazo em horas uteis','limite 1 do calendario nao documentado',
    'prazo_horas_uteis gravado; calendario de horas uteis/feriados NAO existe no material nem no codigo (coluna prazo_em existe e nao e preenchida)');
END $$;

DO $$
DECLARE msg text;
BEGIN
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM public.tarefas_logistica_sincronizar(1);
    msg := 'ACEITOU (errado)';
  EXCEPTION WHEN others THEN msg := sqlstate || ' ' || left(sqlerrm, 40);
  END;
  RESET ROLE;
  INSERT INTO public.e710_resultado VALUES ('Sem permissao: visitante chama a sincronizacao','42501', msg);
END $$;

SELECT caso, esperado, obtido FROM public.e710_resultado;
COMMIT;
