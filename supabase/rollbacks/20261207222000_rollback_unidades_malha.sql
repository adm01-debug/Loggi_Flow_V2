-- Reverte 20261207222000 (etapa 021): remove unidades e malha CEP.
-- Atencao: apaga o cache de cobertura; volta a consultar a API a cada cotacao.
DROP TABLE IF EXISTS public.malha_cep CASCADE;
DROP TABLE IF EXISTS public.unidades_transportadora CASCADE;
