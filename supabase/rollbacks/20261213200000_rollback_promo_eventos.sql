-- Rollback da migration 20261213200000 (kit de eventos RB-004 no Loggi).
--
-- A migration só criou objetos novos (nenhuma tabela existente do Loggi foi tocada),
-- então o rollback remove exatamente o que ela criou. O que NÃO volta: o conteúdo
-- das tabelas do barramento (outbox, outbox_entregas, evento_inbox,
-- evento_destinos, evento_publicacao_falha) — eventos publicados, recebidos e
-- falhas registradas são apagados junto com as tabelas.
BEGIN;

DROP VIEW IF EXISTS public.evento_fila_saude;

DROP FUNCTION IF EXISTS public.eventos_publicar(text, text, jsonb, jsonb, text, int);
DROP FUNCTION IF EXISTS public.eventos_reservar_lote(int);
DROP FUNCTION IF EXISTS public.eventos_finalizar(uuid, text, boolean, text);
DROP FUNCTION IF EXISTS public.eventos_receber(uuid, text, text, timestamptz, jsonb, jsonb);
DROP FUNCTION IF EXISTS public.eventos_reenfileirar(uuid, text);
DROP FUNCTION IF EXISTS public.eventos_reprocessar_entrada(uuid);
DROP FUNCTION IF EXISTS public.eventos_reenviar_janela(text, timestamptz, timestamptz);

DROP TABLE IF EXISTS public.outbox_entregas;
DROP TABLE IF EXISTS public.evento_publicacao_falha;
DROP TABLE IF EXISTS public.evento_inbox;
DROP TABLE IF EXISTS public.outbox;
DROP TABLE IF EXISTS public.evento_destinos;

COMMIT;
