-- Rollback de 20261214103000_user_achievements_e_levels_insert_so_backend.sql
-- Recria as policies genericas como estavam depois de 20260513192139 e remove
-- a RPC grant_user_achievement (o cliente antigo voltaria a inserir direto).

DROP FUNCTION IF EXISTS public.grant_user_achievement(uuid);

DROP POLICY IF EXISTS "Backend inserts user achievements" ON public.user_achievements;
CREATE POLICY "Strict insert user achievements" ON public.user_achievements
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Backend inserts user levels" ON public.user_levels;
CREATE POLICY "Strict insert user levels" ON public.user_levels
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);