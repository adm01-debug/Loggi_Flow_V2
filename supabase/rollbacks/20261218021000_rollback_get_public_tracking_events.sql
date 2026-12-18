-- Rollback de 20261218021000_get_public_tracking_events.sql (etapa 088).
--
-- Remove a função da trilha pública. Nada mais é tocado: a migration original
-- só criou a função e os grants dela; `get_public_tracking` (a do estado) não
-- foi alterada e continua respondendo.
--
-- Efeito de reverter: a página `/rastrear` volta a mostrar só o estado atual da
-- entrega, sem o caminho. O front trata a ausência da função como "sem trilha"
-- (`src/hooks/logistics/useRastreioPublicoEventos.ts` devolve lista vazia em
-- erro), então a tela não quebra — só deixa de exibir a seção.

DROP FUNCTION IF EXISTS public.get_public_tracking_events(text);
