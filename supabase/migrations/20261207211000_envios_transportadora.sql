-- =============================================================================
-- Etapa 014 — Envio por transportadora
-- =============================================================================
-- Medido em 2026-12-07: `entregas.codigo_rastreamento` e
-- `entregas.link_rastreamento` guardam um unico protocolo por entrega. Uma
-- reentrega, um redespacho ou uma troca de transportadora sobrescreve o dado
-- anterior e o historico se perde. Nao existe onde guardar CT-e, serie,
-- chave do CT-e, `billOfLadingId` da Rodonaves nem a unidade emissora.
--
-- Regras fechadas de proposito:
--   * uma entrega pode ter N envios; o vigente e o de `cancelado_em IS NULL`
--     mais recente;
--   * `protocolo` + `transportadora_id` e unico entre envios vivos;
--   * `status_normalizado` usa as fases canonicas da etapa 028, para o kanban
--     nao depender do vocabulario de cada transportadora;
--   * soft delete por `deleted_at`, como o resto do sistema.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.envios_transportadora (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entrega_id uuid NOT NULL REFERENCES public.entregas(id) ON DELETE CASCADE,
  transportadora_id uuid NOT NULL REFERENCES public.transportadoras(id),
  protocolo text,
  numero_cte text,
  serie_cte text,
  chave_cte text,
  bill_of_lading_id text,
  unidade_emissora text,
  prazo_previsto timestamp with time zone,
  status_normalizado text,
  ultimo_evento_em timestamp with time zone,
  ultimo_evento_descricao text,
  cancelado_em timestamp with time zone,
  motivo_cancelamento text,
  payload jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  deleted_at timestamp with time zone
);

COMMENT ON TABLE public.envios_transportadora IS
  'Cada despacho de uma entrega por uma transportadora (permite reentrega e redespacho). Etapa 014.';
COMMENT ON COLUMN public.envios_transportadora.bill_of_lading_id IS
  'Identificador do conhecimento de transporte na API da transportadora (Rodonaves: billOfLadingId).';
COMMENT ON COLUMN public.envios_transportadora.status_normalizado IS
  'Fase canonica da etapa 028 (cotado, coletado, em_transito, ...), independente do vocabulario da transportadora.';

CREATE UNIQUE INDEX IF NOT EXISTS envios_transportadora_protocolo_unico
  ON public.envios_transportadora (transportadora_id, protocolo)
  WHERE protocolo IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS envios_transportadora_chave_cte_unica
  ON public.envios_transportadora (chave_cte)
  WHERE chave_cte IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS envios_transportadora_entrega_idx
  ON public.envios_transportadora (entrega_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS envios_transportadora_bol_idx
  ON public.envios_transportadora (bill_of_lading_id)
  WHERE bill_of_lading_id IS NOT NULL;

DROP TRIGGER IF EXISTS envios_transportadora_updated_at ON public.envios_transportadora;
CREATE TRIGGER envios_transportadora_updated_at
  BEFORE UPDATE ON public.envios_transportadora
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.envios_transportadora ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read envios_transportadora" ON public.envios_transportadora;
CREATE POLICY "Authenticated can read envios_transportadora"
  ON public.envios_transportadora FOR SELECT TO authenticated
  USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Admins can write envios_transportadora" ON public.envios_transportadora;
CREATE POLICY "Admins can write envios_transportadora"
  ON public.envios_transportadora FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.envios_transportadora TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.envios_transportadora TO service_role;
