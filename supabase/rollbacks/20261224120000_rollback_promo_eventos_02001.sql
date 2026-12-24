-- Rollback de 20261224120000_promo_eventos_02001.sql.
--
-- O modelo 0.20.1 e um superconjunto do anterior: tabelas, filas e destinos nao
-- mudam, entao o que se desfaz e so o que e novo e visivel. As funcoes que ja
-- existiam ficam na versao 0.20.1 (a edge 0.19.28 e a 0.20.1 falam com elas do
-- mesmo jeito); para voltar o corpo antigo delas, reaplique
-- supabase/migrations/20261213200000_promo_eventos.sql depois deste arquivo.
drop view if exists public.evento_rota_saude;
drop view if exists public.evento_rota_entrada;
drop function if exists public.eventos_rota_testar(text, text);
