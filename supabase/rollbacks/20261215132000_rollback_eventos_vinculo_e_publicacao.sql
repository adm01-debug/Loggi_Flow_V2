-- Rollback da migration 20261215132000 (vinculo pedido/compra + publicacao dos fatos).
--
-- Desfazer = dropar, na ordem inversa, gatilhos, funcoes, tabelas de itens e as
-- colunas de vinculo. Os dados de itens (entrega_itens/coleta_itens) e os ids
-- universais gravados nas colunas sao perdidos: eles nao existem em nenhum outro
-- lugar do Loggi, entao exporte antes se o rollback for de verdade:
--   copy (select * from public.entrega_itens) to '/tmp/entrega_itens.csv' csv header;
--   copy (select * from public.coleta_itens) to '/tmp/coleta_itens.csv' csv header;
--   copy (select id, champions_pedido_id from public.entregas where champions_pedido_id is not null) to '/tmp/entregas_vinculo.csv' csv header;
--   copy (select id, supply_pedido_compra_id from public.coletas where supply_pedido_compra_id is not null) to '/tmp/coletas_vinculo.csv' csv header;
-- A outbox ja publicada nao e desfeita aqui (ela e do kit, rollback em
-- 20261213200000_rollback_promo_eventos.sql).
BEGIN;

-- 4. Entrada da malha e RPC de vinculo da coleta
DROP TRIGGER IF EXISTS tr_eventos_loggi_vinculo ON public.evento_inbox;
DROP FUNCTION IF EXISTS public.eventos_loggi_vinculo();
DROP FUNCTION IF EXISTS public.loggi_reprocessar_inbox(int);
DROP FUNCTION IF EXISTS public.loggi_processar_inbox(uuid);
DROP FUNCTION IF EXISTS public.loggi_vincular_romaneio(uuid);
DROP FUNCTION IF EXISTS public.loggi_vincular_nf_autorizada(uuid);
DROP FUNCTION IF EXISTS public.loggi_vincular_coleta(uuid, text, jsonb);

-- 3. Gatilhos do fato
DROP TRIGGER IF EXISTS tr_eventos_loggi_entrega_toque ON public.entrega_itens;
DROP FUNCTION IF EXISTS public.eventos_loggi_entrega_toque();
DROP TRIGGER IF EXISTS tr_eventos_loggi_coleta_toque ON public.coleta_itens;
DROP FUNCTION IF EXISTS public.eventos_loggi_coleta_toque();
DROP TRIGGER IF EXISTS tr_eventos_loggi_entrega ON public.entregas;
DROP TRIGGER IF EXISTS tr_eventos_loggi_coleta ON public.coletas;
DROP FUNCTION IF EXISTS public.eventos_loggi_entrega();
DROP FUNCTION IF EXISTS public.eventos_loggi_coleta();
DROP FUNCTION IF EXISTS public.loggi_entrega_total(uuid, text);
DROP FUNCTION IF EXISTS public.loggi_registrar_falha(text, text, text);

-- 2. Itens por remessa/coleta
DROP TABLE IF EXISTS public.entrega_itens;
DROP TABLE IF EXISTS public.coleta_itens;

-- 1. Ids universais
DROP INDEX IF EXISTS public.entregas_champions_pedido_idx;
DROP INDEX IF EXISTS public.entregas_finance_nf_idx;
DROP INDEX IF EXISTS public.coletas_supply_pedido_idx;
ALTER TABLE public.entregas DROP COLUMN IF EXISTS champions_pedido_id;
ALTER TABLE public.entregas DROP COLUMN IF EXISTS finance_nf_id;
ALTER TABLE public.coletas  DROP COLUMN IF EXISTS supply_pedido_compra_id;

COMMIT;