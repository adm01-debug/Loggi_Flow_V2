-- Reverte 20261207220000 (etapa 019): remove faturas e itens cobrados.
-- Atencao: apaga a conciliacao de frete ja importada das faturas.
DROP TABLE IF EXISTS public.itens_fatura CASCADE;
DROP TABLE IF EXISTS public.faturas_transportadora CASCADE;
DROP TYPE IF EXISTS public.fatura_status;
