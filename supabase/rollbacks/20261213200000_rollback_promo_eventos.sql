-- Rollback da migration 20261213200000 (barramento de eventos, kit 0.15.4).
--
-- A migration e reaplicavel e nao tem DROP de coluna nem de dado: desfaze-la e
-- dropar, na ordem inversa, o que ela criou. As tabelas sao dropadas COM os
-- dados (sao a fila em transito). Antes de rodar em producao, esvazie a outbox
-- pendente ou ela se perde:
--   select destino, count(*) from public.outbox_entregas where status <> 'entregue' group by 1;
--
-- Nao ha trabalho de cron a desfazer: esta migration nao agenda job (o disparo
-- do despachante e feito fora dela). Retire antes o bloco [functions.eventos-despachante]
-- e as funcoes eventos-inbox/eventos-despachante do deploy, senao a edge passa a
-- chamar RPC que nao existe mais.
BEGIN;

-- 4.2 Saude da fila
DROP VIEW IF EXISTS public.evento_fila_saude;

-- 4.1 Caminho de volta (E016)
DROP FUNCTION IF EXISTS public.eventos_reenviar_janela(text, timestamptz, timestamptz);
DROP FUNCTION IF EXISTS public.eventos_reprocessar_entrada(uuid);
DROP FUNCTION IF EXISTS public.eventos_reenfileirar(uuid, text);

-- 3. Inbox
DROP FUNCTION IF EXISTS public.eventos_receber(uuid, text, text, timestamptz, jsonb, jsonb);

-- 2. Outbox / despacho
DROP FUNCTION IF EXISTS public.eventos_finalizar(uuid, text, boolean, text);
DROP FUNCTION IF EXISTS public.eventos_reservar_lote(int);
DROP FUNCTION IF EXISTS public.eventos_publicar(text, text, jsonb, jsonb, text, int);

-- Tabelas. Filhas antes das maes (outbox_entregas referencia outbox e evento_destinos).
DROP TABLE IF EXISTS public.outbox_entregas;
DROP TABLE IF EXISTS public.outbox;
DROP TABLE IF EXISTS public.evento_inbox;
DROP TABLE IF EXISTS public.evento_publicacao_falha;
DROP TABLE IF EXISTS public.evento_destinos;

COMMIT;