-- Reverte 20261207212000 (etapa 015): remove a tabela particionada de eventos.
-- Atencao: apaga todo o historico granular de rastreio (as particoes caem junto).
DROP TABLE IF EXISTS public.eventos_rastreio CASCADE;
