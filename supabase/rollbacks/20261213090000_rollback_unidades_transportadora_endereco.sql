-- Rollback da migration 20261213090000 (etapa 096).
BEGIN;

ALTER TABLE public.unidades_transportadora
  DROP CONSTRAINT IF EXISTS unidades_transportadora_cep_formato;

ALTER TABLE public.unidades_transportadora
  DROP COLUMN IF EXISTS horario_funcionamento,
  DROP COLUMN IF EXISTS telefone,
  DROP COLUMN IF EXISTS cep,
  DROP COLUMN IF EXISTS bairro,
  DROP COLUMN IF EXISTS complemento,
  DROP COLUMN IF EXISTS numero,
  DROP COLUMN IF EXISTS logradouro;

COMMIT;
