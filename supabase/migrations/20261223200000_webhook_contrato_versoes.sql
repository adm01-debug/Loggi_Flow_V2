-- =============================================================================
-- Etapas 120 e 123 — versao por parceiro e recusas de contrato por campo.
--
-- Antes: nao havia onde saber quem ainda manda v1. O `contract_test_logs` guarda
-- o resultado da validacao, mas nao a versao negociada nem qual campo o parceiro
-- deixou de mandar. Sem isso nao ha como decidir a descontinuacao (etapa 124)
-- nem avisar o parceiro sobre o campo especifico que quebrou.
--
-- 1. `freight_webhooks.contract_version` — versao usada em cada entrega recebida.
-- 2. `webhook_contract_violations` — uma linha por campo recusado, com a versao
--    em que o parceiro estava, para o painel /webhooks agrupar por parceiro.
-- =============================================================================

ALTER TABLE public.freight_webhooks
  ADD COLUMN IF NOT EXISTS contract_version TEXT NOT NULL DEFAULT 'v1';

COMMENT ON COLUMN public.freight_webhooks.contract_version IS
  'Versao do contrato negociada no recebimento (v1/v2). Fonte para decidir a descontinuacao do v1.';

CREATE INDEX IF NOT EXISTS idx_freight_webhooks_versao
  ON public.freight_webhooks (contract_version, created_at DESC);

CREATE TABLE IF NOT EXISTS public.webhook_contract_violations (
  id BIGSERIAL PRIMARY KEY,
  parceiro TEXT NOT NULL,
  versao TEXT NOT NULL,
  codigo TEXT NOT NULL,
  campo TEXT,
  mensagem TEXT,
  request_id TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.webhook_contract_violations IS
  'Campos recusados na validacao dos webhooks de terceiro, por parceiro e versao (etapa 123).';

CREATE INDEX IF NOT EXISTS idx_wcv_parceiro_versao
  ON public.webhook_contract_violations (parceiro, criado_em DESC);

ALTER TABLE public.webhook_contract_violations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.webhook_contract_violations FROM PUBLIC, anon;
GRANT SELECT ON public.webhook_contract_violations TO authenticated;

DROP POLICY IF EXISTS "Admin le recusas de contrato" ON public.webhook_contract_violations;
CREATE POLICY "Admin le recusas de contrato" ON public.webhook_contract_violations
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));
