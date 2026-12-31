-- E590b: a mesma entrega nao pode ficar presa a duas faturas.
--
-- A tela ConciliacaoAutomatica ja evita reaproveitar entrega dentro da rodada
-- (src/lib/conciliacaoSemDuplicar.ts), mas nada no banco impedia que duas
-- rodadas, dois operadores ou a conciliacao manual gravassem a mesma entrega em
-- itens diferentes. Sem trava, isso e pagamento em dobro.
--
-- Item pendente pode repetir: o mesmo numero de entrega aparece em mais de uma
-- fatura importada antes de alguem decidir qual vale. A trava so vale para
-- item com resultado gravado.

-- 1. Se ja houver entrega presa a dois itens, o indice unico nao sobe. Recusa
--    com a lista, para a limpeza ser feita com decisao e nao no chute.
DO $checagem$
DECLARE
  v_repetidos text;
BEGIN
  SELECT string_agg(item_sistema_id::text || ' (' || quantos || ' itens)', ', ')
    INTO v_repetidos
  FROM (
    SELECT item_sistema_id, count(*) AS quantos
      FROM public.conciliacao_itens_importados
     WHERE item_sistema_id IS NOT NULL
       AND status IN ('conciliado', 'divergencia')
     GROUP BY item_sistema_id
    HAVING count(*) > 1
  ) d;

  IF v_repetidos IS NOT NULL THEN
    RAISE EXCEPTION
      'E590b: entrega presa a mais de uma fatura, limpe antes: %', v_repetidos
      USING ERRCODE = '23505',
            HINT = 'Veja por item: select * from conciliacao_itens_importados where item_sistema_id in (...);';
  END IF;
END
$checagem$;

-- 2. A trava.
CREATE UNIQUE INDEX IF NOT EXISTS idx_conciliacao_itens_entrega_unica
  ON public.conciliacao_itens_importados (item_sistema_id)
  WHERE item_sistema_id IS NOT NULL
    AND status IN ('conciliado', 'divergencia');

COMMENT ON INDEX public.idx_conciliacao_itens_entrega_unica IS
  'E590b: uma entrega do sistema casa com um item com resultado por vez; o app trata 23505 como "ja conciliado".';