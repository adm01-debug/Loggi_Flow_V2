-- =============================================================================
-- Etapa 017 — Cotacoes completas
-- =============================================================================
-- Medido em 2026-12-07: `cotacoes_frete` tem 9 colunas (entrega,
-- transportadora, valor, prazo, selecionada). O protocolo devolvido por
-- `gera-cotacao` nao e guardado em lugar nenhum — a coleta da etapa 076 precisa
-- dele —, a validade se perde, e um mes depois nao ha como provar o que a
-- transportadora respondeu. Payload e resposta ficam so no log da Edge.
--
-- Regras fechadas de proposito:
--   * `protocolo` unico por transportadora quando existir;
--   * `status` separa simulacao (etapa 037) de cotacao gerada e de cotacao ja
--     convertida em coleta;
--   * `origem` diz se veio de acao manual, do motor multicanal (etapa 159) ou
--     de cron;
--   * `payload`/`resposta` guardam a chamada crua para auditoria e replay.
-- =============================================================================

CREATE TYPE public.cotacao_status AS ENUM (
  'simulada',
  'gerada',
  'convertida_coleta',
  'expirada',
  'cancelada'
);

CREATE TYPE public.cotacao_origem AS ENUM (
  'manual',
  'automatica',
  'multicanal',
  'cron'
);

ALTER TABLE public.cotacoes_frete
  ADD COLUMN IF NOT EXISTS protocolo text,
  ADD COLUMN IF NOT EXISTS validade_em timestamp with time zone,
  ADD COLUMN IF NOT EXISTS cubado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS distancia_km numeric(10, 2),
  ADD COLUMN IF NOT EXISTS prazo_pf_dias integer,
  ADD COLUMN IF NOT EXISTS prazo_pj_dias integer,
  ADD COLUMN IF NOT EXISTS unidade_origem text,
  ADD COLUMN IF NOT EXISTS unidade_destino text,
  ADD COLUMN IF NOT EXISTS status public.cotacao_status NOT NULL DEFAULT 'simulada',
  ADD COLUMN IF NOT EXISTS origem public.cotacao_origem NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS payload jsonb,
  ADD COLUMN IF NOT EXISTS resposta jsonb,
  ADD COLUMN IF NOT EXISTS deleted_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone NOT NULL DEFAULT now();

COMMENT ON COLUMN public.cotacoes_frete.protocolo IS
  'Protocolo devolvido pela transportadora ao gerar a cotacao; a coleta da etapa 076 usa.';
COMMENT ON COLUMN public.cotacoes_frete.cubado IS
  'Cotacao feita com peso cubado (dimensoes da embalagem) em vez de peso real.';

CREATE UNIQUE INDEX IF NOT EXISTS cotacoes_frete_protocolo_unico
  ON public.cotacoes_frete (transportadora_id, protocolo)
  WHERE protocolo IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS cotacoes_frete_entrega_idx
  ON public.cotacoes_frete (entrega_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS cotacoes_frete_status_idx
  ON public.cotacoes_frete (status)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS cotacoes_frete_updated_at ON public.cotacoes_frete;
CREATE TRIGGER cotacoes_frete_updated_at
  BEFORE UPDATE ON public.cotacoes_frete
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Policies de `cotacoes_frete` ficam como estao (view/insert/update para
-- authenticated, delete para admin, de 20260317223512). Esta etapa so acrescenta
-- colunas: reescrever policy aqui mudaria quem pode cotar, o que nao foi pedido.
GRANT SELECT ON public.cotacoes_frete TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cotacoes_frete TO service_role;
