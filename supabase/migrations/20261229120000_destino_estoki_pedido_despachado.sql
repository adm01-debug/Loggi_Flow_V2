-- Tarefa #234: o Estoki passa a receber `pedido.despachado` e `pedido.entregue`.
--
-- POR QUE AGORA: o Estoki tem `create-shipment` e `shipping-label` que nunca foram
-- ao ar (a segunda inventa codigo de rastreio e endereco de remetente). Frete e do
-- Loggi, e o caminho certo e o aviso: o Estoki manda `romaneio.pronto`, o Loggi
-- despacha e avisa de volta. Sem esses dois tipos na lista do destino, `eventos_publicar`
-- nem cria a linha em `outbox_entregas` (ela so seleciona destino onde
-- `p_tipo = any(d.tipos)`), entao o aviso nunca chegava ao Estoki.
--
-- O QUE NAO MUDA: o destino `estoki.inbox` ja existe desde 20261223180000 para
-- `coleta.realizada`. Esta migration SOMA dois tipos ao mesmo destino; criar um
-- segundo destino com o mesmo nome duplicaria a entrega.
--
-- `dados.rastreio` ja vai no aviso desde 20261215132000: a montagem inclui o campo
-- quando `codigo_rastreamento` nao e nulo e `jsonb_strip_nulls` o omite quando e.
-- Nada aqui inventa codigo.
--
-- DEPENDE DO MESMO SEGREDO: a entrega so e aceita quando o valor de
-- `PROMO_EVENTOS_ESTOKI` (chave `ativa`) deste projeto estiver em
-- `PROMO_EVENTOS_WEBHOOK_SECRETS` do Estoki. Enquanto nao estiver, a linha fica em
-- `outbox_entregas` e e retentada ate `max_tentativas` — nada se perde.
--
-- IDEMPOTENTE: reaplicar nao duplica tipo (o `except` de arrays) e nao duplica destino.
-- Rollback: supabase/rollbacks/20261229120000_rollback_destino_estoki_pedido_despachado.sql

-- 1) Destino existente ganha os dois tipos.
UPDATE public.evento_destinos d
   SET tipos = (
         SELECT array_agg(DISTINCT t ORDER BY t)
           FROM unnest(d.tipos || ARRAY['pedido.despachado', 'pedido.entregue']) AS t
       )
 WHERE d.nome = 'estoki.inbox'
   AND NOT (d.tipos @> ARRAY['pedido.despachado', 'pedido.entregue']);

-- 2) Se o destino nao existir (banco sem a 20261223180000), nasce completo:
--    coleta.realizada continua sendo dele, agora junto dos dois avisos de pedido.
INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env, nome_chave, ativo, max_tentativas)
SELECT 'estoki.inbox',
       'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox',
       ARRAY['coleta.realizada', 'pedido.despachado', 'pedido.entregue'],
       'PROMO_EVENTOS_ESTOKI',
       'ativa',
       true,
       8
WHERE NOT EXISTS (SELECT 1 FROM public.evento_destinos d WHERE d.nome = 'estoki.inbox');
