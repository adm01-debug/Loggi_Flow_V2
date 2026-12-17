-- Reverte 20261207213000 (etapa 016): remove o dicionario de codigos no banco.
-- O normalizador em supabase/functions/_shared/rodonaves-events.ts continua valendo.
DROP TRIGGER IF EXISTS codigos_rastreio_audita ON public.codigos_rastreio;
DROP TABLE IF EXISTS public.codigos_rastreio CASCADE;
