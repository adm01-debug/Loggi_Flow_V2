-- Reverte 20261205140000: as colunas voltam a exigir o número enviado pelo
-- cliente e as funções de default são removidas.
ALTER TABLE public.coletas  ALTER COLUMN numero_coleta  DROP DEFAULT;
ALTER TABLE public.entregas ALTER COLUMN numero_entrega DROP DEFAULT;

DROP FUNCTION IF EXISTS public.proximo_numero_coleta();
DROP FUNCTION IF EXISTS public.proximo_numero_entrega();
