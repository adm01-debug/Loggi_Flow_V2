-- Reverte 20261207211000 (etapa 014): remove a tabela de envios por transportadora.
-- Dependida por itens_fatura e notificacoes_envio: reverta 019 e 023 antes.
DROP TABLE IF EXISTS public.envios_transportadora CASCADE;
