-- =============================================================================
-- Etapa 020 — Cadastro real de transportadoras
-- =============================================================================
-- Medido em 2026-12-07: `transportadoras` tem 22 colunas e nenhuma identifica a
-- transportadora para o codigo. `supabase/functions/rodonaves-api/index.ts:1927`
-- acha a Rodonaves por `.or(nome_fantasia.ilike.%rodonaves%,...)` — renomear o
-- cadastro quebra a integracao em silencio. O CNPJ real 44.914.992/0001-38 nao
-- aparece em `supabase/` nem em `src/`; o seed usa CNPJ ficticio com digito
-- verificador invalido.
--
-- Regras fechadas de proposito:
--   * `codigo_integracao` e a chave estavel: o codigo passa a resolver a
--     transportadora por ele, nunca por nome;
--   * unico quando preenchido — nao existem duas Rodonaves;
--   * `filial` e o codigo da filial emissora (Rodonaves 207);
--   * `rank` e o tier comercial (diamond..bronze), separado de
--     `score_performance` que e medicao operacional.
-- =============================================================================

ALTER TABLE public.transportadoras
  ADD COLUMN IF NOT EXISTS codigo_integracao text,
  ADD COLUMN IF NOT EXISTS filial text,
  ADD COLUMN IF NOT EXISTS rank text;

COMMENT ON COLUMN public.transportadoras.codigo_integracao IS
  'Chave estavel usada pelo codigo para resolver a transportadora (rodonaves, lalamove, ...).';
COMMENT ON COLUMN public.transportadoras.filial IS
  'Codigo da filial emissora padrao (Rodonaves: 207).';
COMMENT ON COLUMN public.transportadoras.rank IS
  'Tier comercial negociado; nao confundir com score_performance (medicao).';

ALTER TABLE public.transportadoras
  DROP CONSTRAINT IF EXISTS transportadoras_rank_valido;
ALTER TABLE public.transportadoras
  ADD CONSTRAINT transportadoras_rank_valido
  CHECK (rank IS NULL OR rank IN ('diamond', 'platinum', 'gold', 'silver', 'bronze'));

CREATE UNIQUE INDEX IF NOT EXISTS transportadoras_codigo_integracao_unico
  ON public.transportadoras (codigo_integracao)
  WHERE codigo_integracao IS NOT NULL AND deleted_at IS NULL;

-- Vincula os cadastros existentes pelo nome atual (uma unica vez, aqui; o codigo
-- nao volta a usar ilike depois desta migration).
UPDATE public.transportadoras SET codigo_integracao = 'rodonaves'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%rodonaves%';
UPDATE public.transportadoras SET codigo_integracao = 'lalamove'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%lalamove%';
UPDATE public.transportadoras SET codigo_integracao = 'loggi'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%loggi%';
UPDATE public.transportadoras SET codigo_integracao = 'melhor_envio'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%melhor envio%';
UPDATE public.transportadoras SET codigo_integracao = 'total_express'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%total express%';
UPDATE public.transportadoras SET codigo_integracao = 'correios'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%correios%';
UPDATE public.transportadoras SET codigo_integracao = 'jadlog'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%jadlog%';
UPDATE public.transportadoras SET codigo_integracao = 'braspress'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%braspress%';
UPDATE public.transportadoras SET codigo_integracao = 'jamef'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%jamef%';
UPDATE public.transportadoras SET codigo_integracao = 'azul_cargo'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%azul cargo%';
UPDATE public.transportadoras SET codigo_integracao = 'sao_miguel'
 WHERE codigo_integracao IS NULL AND nome_fantasia ILIKE '%s%o miguel%';

-- Rodonaves: CNPJ real, filial 207 e tier Diamond (contrato comercial vigente).
UPDATE public.transportadoras
   SET cnpj = '44914992000138',
       filial = '207',
       rank = 'diamond',
       api_disponivel = true,
       homologada = true,
       updated_at = now()
 WHERE codigo_integracao = 'rodonaves';

ALTER TABLE public.transportadoras ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.transportadoras TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transportadoras TO service_role;
