BEGIN;

-- Volta ao estado anterior: sem a trava, uma entrega podia aparecer em mais de
-- um item com resultado. Derrubar o indice nao apaga dado; nenhuma linha muda.
DROP INDEX IF EXISTS public.idx_conciliacao_itens_entrega_unica;

COMMIT;