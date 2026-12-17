-- =============================================================================
-- Etapa 019 — Faturas e conciliacao de frete
-- =============================================================================
-- Medido em 2026-12-07: existe `conciliacoes` (nome, periodo, totais) mas
-- nenhuma tabela guarda a fatura da transportadora nem os CT-es que ela cobra.
-- A conferencia cotado x cobrado (etapa 101) e a contestacao (103) nao tem onde
-- amarrar valor cobrado a valor cotado.
--
-- Regras fechadas de proposito:
--   * `faturas_transportadora` guarda cabecalho (numero, vencimento, valor,
--     boleto, status) e se liga a `conciliacoes` quando entrar numa;
--   * `itens_fatura` guarda cada CT-e com valor cobrado e o vinculo ao envio
--     (por chave do CT-e ou pela chave da NF-e, quando o CT-e ainda nao existe);
--   * item conciliado aponta para a cotacao que o originou, entao cotado x
--     cobrado fica lado a lado sem recalculo.
-- =============================================================================

CREATE TYPE public.fatura_status AS ENUM (
  'recebida',
  'em_conferencia',
  'conciliada',
  'contestada',
  'paga',
  'cancelada'
);

CREATE TABLE IF NOT EXISTS public.faturas_transportadora (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transportadora_id uuid NOT NULL REFERENCES public.transportadoras(id),
  numero text NOT NULL,
  serie text,
  emissao date,
  vencimento date,
  valor_total numeric(14, 2),
  boleto_url text,
  linha_digitavel text,
  status public.fatura_status NOT NULL DEFAULT 'recebida',
  conciliacao_id uuid REFERENCES public.conciliacoes(id) ON DELETE SET NULL,
  arquivo_url text,
  observacoes text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.faturas_transportadora IS
  'Fatura da transportadora com CT-es cobrados, para conciliacao de frete. Etapa 019.';

CREATE UNIQUE INDEX IF NOT EXISTS faturas_transportadora_numero_unico
  ON public.faturas_transportadora (transportadora_id, numero, coalesce(serie, ''))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS faturas_transportadora_vencimento_idx
  ON public.faturas_transportadora (vencimento)
  WHERE deleted_at IS NULL AND status IN ('recebida', 'em_conferencia', 'contestada');

CREATE TABLE IF NOT EXISTS public.itens_fatura (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fatura_id uuid NOT NULL REFERENCES public.faturas_transportadora(id) ON DELETE CASCADE,
  numero_cte text,
  chave_cte text,
  chave_nfe text,
  envio_id uuid REFERENCES public.envios_transportadora(id) ON DELETE SET NULL,
  entrega_id uuid REFERENCES public.entregas(id) ON DELETE SET NULL,
  cotacao_id uuid REFERENCES public.cotacoes_frete(id) ON DELETE SET NULL,
  valor_cobrado numeric(14, 2) NOT NULL,
  valor_cotado numeric(14, 2),
  diferenca numeric(14, 2) GENERATED ALWAYS AS (valor_cobrado - coalesce(valor_cotado, valor_cobrado)) STORED,
  peso_cobrado_kg numeric(10, 3),
  status text NOT NULL DEFAULT 'pendente',
  motivo_divergencia text,
  payload jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT itens_fatura_status_valido
    CHECK (status IN ('pendente', 'conciliado', 'divergente', 'contestado', 'aceito'))
);

COMMENT ON TABLE public.itens_fatura IS
  'Cada CT-e cobrado numa fatura, com valor cotado ao lado para conferencia. Etapa 019.';
COMMENT ON COLUMN public.itens_fatura.diferenca IS
  'valor_cobrado - valor_cotado; zero quando ainda nao ha cotacao vinculada.';

CREATE INDEX IF NOT EXISTS itens_fatura_fatura_idx
  ON public.itens_fatura (fatura_id);

CREATE INDEX IF NOT EXISTS itens_fatura_envio_idx
  ON public.itens_fatura (envio_id)
  WHERE envio_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS itens_fatura_chave_nfe_idx
  ON public.itens_fatura (chave_nfe)
  WHERE chave_nfe IS NOT NULL;

DROP TRIGGER IF EXISTS faturas_transportadora_updated_at ON public.faturas_transportadora;
CREATE TRIGGER faturas_transportadora_updated_at
  BEFORE UPDATE ON public.faturas_transportadora
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS itens_fatura_updated_at ON public.itens_fatura;
CREATE TRIGGER itens_fatura_updated_at
  BEFORE UPDATE ON public.itens_fatura
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.faturas_transportadora ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itens_fatura ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read faturas_transportadora" ON public.faturas_transportadora;
CREATE POLICY "Authenticated can read faturas_transportadora"
  ON public.faturas_transportadora FOR SELECT TO authenticated
  USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Admins can write faturas_transportadora" ON public.faturas_transportadora;
CREATE POLICY "Admins can write faturas_transportadora"
  ON public.faturas_transportadora FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated can read itens_fatura" ON public.itens_fatura;
CREATE POLICY "Authenticated can read itens_fatura"
  ON public.itens_fatura FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can write itens_fatura" ON public.itens_fatura;
CREATE POLICY "Admins can write itens_fatura"
  ON public.itens_fatura FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.faturas_transportadora TO authenticated;
GRANT SELECT ON public.itens_fatura TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.faturas_transportadora TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.itens_fatura TO service_role;
