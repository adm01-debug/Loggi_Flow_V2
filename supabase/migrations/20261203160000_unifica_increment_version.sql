-- Ficha 01-05: `logistica_reversa` nasceu com uma segunda versao da funcao de
-- versao (`increment_version()`), que faz `NEW.version = OLD.version + 1` e
-- portanto grava NULL quando a coluna esta nula (qualquer DEFAULT NULL ou
-- reset). Isso faz a linha sair do filtro `.eq("version", v)` para sempre.
-- Unifica no `increment_version_column()` canonico e normaliza as linhas
-- existentes para nao ficar nenhuma com versao nula.
UPDATE public.logistica_reversa SET version = 0 WHERE version IS NULL;

DROP TRIGGER IF EXISTS trg_increment_logistica_reversa_version ON public.logistica_reversa;
CREATE TRIGGER trg_increment_logistica_reversa_version
  BEFORE UPDATE ON public.logistica_reversa
  FOR EACH ROW EXECUTE FUNCTION public.increment_version_column();

DROP FUNCTION IF EXISTS public.increment_version();