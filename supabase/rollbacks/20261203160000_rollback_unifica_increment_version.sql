-- Rollback de 20261203160000: restaura a funcao propria de logistica_reversa.
-- A normalizacao dos NULLs nao e revertida de proposito (versao nula nunca foi
-- um estado desejado).
CREATE OR REPLACE FUNCTION public.increment_version()
RETURNS TRIGGER AS $$
BEGIN
  NEW.version = COALESCE(OLD.version, 0) + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_increment_logistica_reversa_version ON public.logistica_reversa;
CREATE TRIGGER trg_increment_logistica_reversa_version
  BEFORE UPDATE ON public.logistica_reversa
  FOR EACH ROW EXECUTE FUNCTION public.increment_version();