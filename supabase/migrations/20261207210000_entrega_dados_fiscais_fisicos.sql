-- =============================================================================
-- Etapa 013 — Dados fiscais e fisicos na entrega
-- =============================================================================
-- Medido em 2026-12-07: `entregas` guarda `nf_remessa` e `nf_remessa_url`, mas
-- nao tem chave da NF-e, valor, peso, volumes e dimensoes. Sem isso a cotacao
-- nao consegue calcular peso cubado (etapa 039), a conferencia de peso da
-- etapa 102 nao tem base, e a conciliacao cotado x cobrado (101) compara valores
-- sem saber o valor declarado da mercadoria.
--
-- Regras fechadas de proposito:
--   * `chave_nfe` e opcional — entrega sem NF ainda existe no fluxo;
--   * quando presente, precisa passar no digito verificador (modulo 11 da
--     chave de 44 digitos), validado no banco e nao so na aplicacao;
--   * `dimensoes` em jsonb com as tres medidas em cm; `peso_cubado_kg` e
--     derivado pela aplicacao (fator da etapa 046), nao por trigger, porque o
--     fator e por cliente e muda com o tempo.
-- =============================================================================

ALTER TABLE public.entregas
  ADD COLUMN IF NOT EXISTS chave_nfe text,
  ADD COLUMN IF NOT EXISTS valor_nf numeric(14, 2),
  ADD COLUMN IF NOT EXISTS peso_kg numeric(10, 3),
  ADD COLUMN IF NOT EXISTS volumes integer,
  ADD COLUMN IF NOT EXISTS dimensoes jsonb,
  ADD COLUMN IF NOT EXISTS peso_cubado_kg numeric(10, 3),
  ADD COLUMN IF NOT EXISTS cnpj_destinatario text;

COMMENT ON COLUMN public.entregas.chave_nfe IS
  'Chave de acesso da NF-e (44 digitos, DV modulo 11). Etapa 013 do plano de transportadoras.';
COMMENT ON COLUMN public.entregas.dimensoes IS
  'Dimensoes da embalagem em cm: {"comprimento":n,"largura":n,"altura":n}.';
COMMENT ON COLUMN public.entregas.peso_cubado_kg IS
  'Peso cubado = volume (m3) x fator de cubagem do cliente (etapa 046).';

-- Validacao do DV da chave NF-e (modulo 11, pesos 2..9 da direita para esquerda).
CREATE OR REPLACE FUNCTION public.chave_nfe_valida(p_chave text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_digitos text;
  v_soma integer := 0;
  v_peso integer := 2;
  v_resto integer;
  v_dv integer;
BEGIN
  IF p_chave IS NULL THEN
    RETURN false;
  END IF;
  v_digitos := regexp_replace(p_chave, '\D', '', 'g');
  IF length(v_digitos) <> 44 THEN
    RETURN false;
  END IF;

  -- 43 primeiros digitos, da direita para a esquerda, peso 2..9 ciclico.
  FOR i IN REVERSE 43..1 LOOP
    v_soma := v_soma + (substr(v_digitos, i, 1)::integer * v_peso);
    v_peso := v_peso + 1;
    IF v_peso > 9 THEN
      v_peso := 2;
    END IF;
  END LOOP;

  v_resto := v_soma % 11;
  v_dv := CASE WHEN v_resto < 2 THEN 0 ELSE 11 - v_resto END;

  RETURN v_dv = substr(v_digitos, 44, 1)::integer;
END;
$$;

COMMENT ON FUNCTION public.chave_nfe_valida(text) IS
  'Confere o digito verificador de uma chave de NF-e de 44 digitos (modulo 11).';

-- Constraint idempotente: so valida quando a chave existe.
ALTER TABLE public.entregas
  DROP CONSTRAINT IF EXISTS entregas_chave_nfe_valida;
ALTER TABLE public.entregas
  ADD CONSTRAINT entregas_chave_nfe_valida
  CHECK (chave_nfe IS NULL OR public.chave_nfe_valida(chave_nfe));

ALTER TABLE public.entregas
  DROP CONSTRAINT IF EXISTS entregas_peso_kg_positivo;
ALTER TABLE public.entregas
  ADD CONSTRAINT entregas_peso_kg_positivo
  CHECK (peso_kg IS NULL OR peso_kg > 0);

ALTER TABLE public.entregas
  DROP CONSTRAINT IF EXISTS entregas_valor_nf_nao_negativo;
ALTER TABLE public.entregas
  ADD CONSTRAINT entregas_valor_nf_nao_negativo
  CHECK (valor_nf IS NULL OR valor_nf >= 0);

-- Mesma chave nao pode ir para duas entregas ativas.
CREATE UNIQUE INDEX IF NOT EXISTS entregas_chave_nfe_unica
  ON public.entregas (chave_nfe)
  WHERE chave_nfe IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS entregas_cnpj_destinatario_idx
  ON public.entregas (cnpj_destinatario)
  WHERE cnpj_destinatario IS NOT NULL;
