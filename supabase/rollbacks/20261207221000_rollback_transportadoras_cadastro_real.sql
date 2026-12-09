-- Reverte 20261207221000 (etapa 020): remove codigo de integracao, filial e rank.
-- Atencao: o codigo volta a resolver transportadora por nome; nao repoe o CNPJ
-- ficticio nem desfaz o CNPJ real da Rodonaves.
DROP INDEX IF EXISTS public.transportadoras_codigo_integracao_unico;
ALTER TABLE public.transportadoras DROP CONSTRAINT IF EXISTS transportadoras_rank_valido;
ALTER TABLE public.transportadoras
  DROP COLUMN IF EXISTS codigo_integracao,
  DROP COLUMN IF EXISTS filial,
  DROP COLUMN IF EXISTS rank;
