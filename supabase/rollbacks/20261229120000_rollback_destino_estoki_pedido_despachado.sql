-- Rollback de 20261229120000: o Estoki volta a receber so `coleta.realizada`.
--
-- Volta ao estado anterior exato: tira os dois tipos que esta migration somou e
-- mantem o destino e os demais tipos. Se a lista ficar vazia, o destino deixaria de
-- receber qualquer evento — nesse caso ele nao e removido (a remocao e da
-- 20261223180000, nao desta).
UPDATE public.evento_destinos d
   SET tipos = (
         SELECT array_agg(t ORDER BY t)
           FROM unnest(d.tipos) AS t
          WHERE t NOT IN ('pedido.despachado', 'pedido.entregue')
       )
 WHERE d.nome = 'estoki.inbox'
   AND d.tipos && ARRAY['pedido.despachado', 'pedido.entregue'];

UPDATE public.evento_destinos d
   SET tipos = ARRAY['coleta.realizada']
 WHERE d.nome = 'estoki.inbox'
   AND d.tipos IS NULL;
