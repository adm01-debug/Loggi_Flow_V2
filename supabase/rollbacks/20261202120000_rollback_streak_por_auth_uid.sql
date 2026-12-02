-- Rollback de supabase/migrations/20261202120000_streak_por_auth_uid.sql
--
-- Remove a sobrecarga sem parâmetro. A versão `update_user_streak(uuid)`, que já
-- existia antes e continua com EXECUTE só para service_role, NÃO é tocada.
-- Depois disto, `authService.updateStreak` volta a cair no caminho de reserva
-- (gravar só `last_activity_date`), porque trata o erro do RPC.

DROP FUNCTION IF EXISTS public.update_user_streak();
