-- Rollback de 20261215190000_credenciais_transportadora_cifradas.sql
-- Devolve a coluna de credenciais em claro (sem os valores: eles so existiam
-- cipherados) e remove a tela/RPC de credenciais. O historico da trilha fica.

DROP FUNCTION IF EXISTS public.transportadora_credenciais_gravar(uuid, text, text);
DROP FUNCTION IF EXISTS public.transportadora_credenciais_chaves(uuid);
DROP FUNCTION IF EXISTS public.transportadora_credenciais_migrar_claro();

GRANT SELECT (credentials) ON public.transportadoras TO anon, authenticated;

DROP TABLE IF EXISTS public.transportadora_credenciais_trilha;

ALTER TABLE public.transportadoras DROP COLUMN IF EXISTS credentials_cifradas;

DROP TABLE IF EXISTS public.app_config;