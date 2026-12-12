-- =============================================================================
-- Etapa 092 — Cobertura Rodonaves no cadastro do cliente
-- =============================================================================
-- A malha de atendimento ja e consultada pela edge (`check-coverage`) e gravada
-- em `malha_cep` (etapa 091), mas o resultado se perdia: o vendedor descobria na
-- cotacao, nao na venda. Aqui o cadastro guarda o que foi conferido.
--
-- Regras fechadas de proposito:
--   * `rodonaves_atende` e tri-estado: NULL = nunca conferido (nao e "nao atende");
--   * `rodonaves_unidade` guarda codigo e nome da unidade que atende o CEP;
--   * `cobertura_consultada_em` permite revalidar (a malha muda).
-- =============================================================================

ALTER TABLE public.clientes
  ADD COLUMN IF NOT EXISTS rodonaves_atende boolean,
  ADD COLUMN IF NOT EXISTS rodonaves_unidade text,
  ADD COLUMN IF NOT EXISTS cobertura_consultada_em timestamp with time zone;

COMMENT ON COLUMN public.clientes.rodonaves_atende IS
  'Etapa 092: CEP do cliente atendido pela Rodonaves. NULL = nao conferido.';
COMMENT ON COLUMN public.clientes.rodonaves_unidade IS
  'Etapa 092: unidade da Rodonaves que atende o CEP (codigo e nome).';
COMMENT ON COLUMN public.clientes.cobertura_consultada_em IS
  'Etapa 092: quando a cobertura foi conferida pela ultima vez.';
