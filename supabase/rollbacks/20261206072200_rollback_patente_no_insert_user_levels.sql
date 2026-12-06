-- Reverte 20261206072200: o gatilho volta a cobrir apenas AFTER UPDATE OF level.
-- O backfill de `rank_id` NAO e revertido: e valor derivado do nivel, e apagar
-- de novo so devolveria a sidebar sem patente.
DROP TRIGGER IF EXISTS on_user_level_up ON public.user_levels;

CREATE TRIGGER on_user_level_up
  AFTER UPDATE OF level ON public.user_levels
  FOR EACH ROW EXECUTE FUNCTION public.update_user_rank();
