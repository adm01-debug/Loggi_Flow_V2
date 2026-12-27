-- Rollback de 20261226233000_promo_eventos_0230.sql.
--
-- O modelo 0.23.0 e um superconjunto do 0.20.1: tabelas, filas e destinos nao
-- mudam, entao o que se desfaz e so o que e novo e visivel. As funcoes que ja
-- existiam ficam na versao 0.23.0 (a edge 0.20.1 e a 0.23.0 falam com elas do
-- mesmo jeito) e continuam usando a coluna `evento_inbox.motivo`, que fica.
--
-- Para voltar tambem o corpo antigo delas, reaplique depois deste arquivo, NESTA ORDEM:
--   1. supabase/migrations/20261224120000_promo_eventos_02001.sql
--   2. supabase/migrations/20261224130000_eventos_publicar_so_servico.sql
-- A segunda e obrigatoria: a primeira devolve a quem usa o app o direito de publicar aviso.
drop view if exists public.evento_inbox_sem_tratador;
drop function if exists public.eventos_reprocessar_sem_tratador(text, timestamptz, int);
drop function if exists public.eventos_tratador_do_sistema(uuid);
