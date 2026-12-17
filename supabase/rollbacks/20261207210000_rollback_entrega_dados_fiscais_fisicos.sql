-- Reverte 20261207210000 (etapa 013): remove dados fiscais e fisicos das entregas.
-- Atencao: apaga chave da NF-e, valor, peso, volumes, dimensoes e CNPJ do destinatario
-- ja capturados das entregas.
DROP INDEX IF EXISTS public.entregas_cnpj_destinatario_idx;
DROP INDEX IF EXISTS public.entregas_chave_nfe_unica;
ALTER TABLE public.entregas DROP CONSTRAINT IF EXISTS entregas_chave_nfe_valida;
ALTER TABLE public.entregas DROP CONSTRAINT IF EXISTS entregas_peso_kg_positivo;
ALTER TABLE public.entregas DROP CONSTRAINT IF EXISTS entregas_valor_nf_nao_negativo;
DROP FUNCTION IF EXISTS public.chave_nfe_valida(text);
ALTER TABLE public.entregas
  DROP COLUMN IF EXISTS chave_nfe,
  DROP COLUMN IF EXISTS valor_nf,
  DROP COLUMN IF EXISTS peso_kg,
  DROP COLUMN IF EXISTS volumes,
  DROP COLUMN IF EXISTS dimensoes,
  DROP COLUMN IF EXISTS peso_cubado_kg,
  DROP COLUMN IF EXISTS cnpj_destinatario;
