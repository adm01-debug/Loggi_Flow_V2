-- =============================================================================
-- Etapa 021 — Unidades da transportadora e malha CEP
-- =============================================================================
-- Medido em 2026-12-07: cobertura de CEP so existe dentro da Edge
-- `rodonaves-api` (checkCoverage chama a API a cada consulta) e nada e guardado.
-- Toda cotacao paga uma chamada de cobertura e a resposta se perde.
--
-- Regras fechadas de proposito:
--   * `unidades_transportadora` identifica a unidade pelo codigo que a
--     transportadora usa, com sigla, cidade e IBGE;
--   * `malha_cep` guarda faixa de CEP (nao CEP unico) com setor e halls
--     devolvidos pela API, mais `consultado_em` para expirar a consulta;
--   * faixa unica por transportadora — sobrepor faixas quebra a resposta.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.unidades_transportadora (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transportadora_id uuid NOT NULL REFERENCES public.transportadoras(id) ON DELETE CASCADE,
  codigo text NOT NULL,
  nome text,
  sigla text,
  cidade text,
  uf text,
  codigo_ibge text,
  tipo text,
  ativa boolean NOT NULL DEFAULT true,
  observacoes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.unidades_transportadora IS
  'Unidades (filiais, CDs, agencias) por transportadora. Etapa 021.';

CREATE UNIQUE INDEX IF NOT EXISTS unidades_transportadora_codigo_unico
  ON public.unidades_transportadora (transportadora_id, codigo);

CREATE INDEX IF NOT EXISTS unidades_transportadora_ibge_idx
  ON public.unidades_transportadora (codigo_ibge)
  WHERE codigo_ibge IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.malha_cep (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transportadora_id uuid NOT NULL REFERENCES public.transportadoras(id) ON DELETE CASCADE,
  cep_inicial text NOT NULL,
  cep_final text NOT NULL,
  unidade_id uuid REFERENCES public.unidades_transportadora(id) ON DELETE SET NULL,
  setor text,
  halls text[],
  codigo_ibge text,
  prazo_dias integer,
  atendido boolean NOT NULL DEFAULT true,
  origem text NOT NULL DEFAULT 'api',
  consultado_em timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT malha_cep_formato_inicial CHECK (cep_inicial ~ '^[0-9]{8}$'),
  CONSTRAINT malha_cep_formato_final CHECK (cep_final ~ '^[0-9]{8}$'),
  CONSTRAINT malha_cep_faixa_valida CHECK (cep_final >= cep_inicial),
  CONSTRAINT malha_cep_origem_valida CHECK (origem IN ('api', 'manual', 'importacao'))
);

COMMENT ON TABLE public.malha_cep IS
  'Faixas de CEP atendidas por unidade da transportadora, com cache da consulta. Etapa 021.';
COMMENT ON COLUMN public.malha_cep.consultado_em IS
  'Quando a faixa foi obtida da API; usado para expirar e reconsultar.';

CREATE UNIQUE INDEX IF NOT EXISTS malha_cep_faixa_unica
  ON public.malha_cep (transportadora_id, cep_inicial, cep_final);

CREATE INDEX IF NOT EXISTS malha_cep_busca_idx
  ON public.malha_cep (transportadora_id, cep_inicial, cep_final);

DROP TRIGGER IF EXISTS unidades_transportadora_updated_at ON public.unidades_transportadora;
CREATE TRIGGER unidades_transportadora_updated_at
  BEFORE UPDATE ON public.unidades_transportadora
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS malha_cep_updated_at ON public.malha_cep;
CREATE TRIGGER malha_cep_updated_at
  BEFORE UPDATE ON public.malha_cep
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.unidades_transportadora ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.malha_cep ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read unidades_transportadora" ON public.unidades_transportadora;
CREATE POLICY "Authenticated can read unidades_transportadora"
  ON public.unidades_transportadora FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can write unidades_transportadora" ON public.unidades_transportadora;
CREATE POLICY "Admins can write unidades_transportadora"
  ON public.unidades_transportadora FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated can read malha_cep" ON public.malha_cep;
CREATE POLICY "Authenticated can read malha_cep"
  ON public.malha_cep FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can write malha_cep" ON public.malha_cep;
CREATE POLICY "Admins can write malha_cep"
  ON public.malha_cep FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.unidades_transportadora TO authenticated;
GRANT SELECT ON public.malha_cep TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.unidades_transportadora TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.malha_cep TO service_role;
