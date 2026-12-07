-- =============================================================================
-- Etapa 018 — Coletas com vinculo a transportadora
-- =============================================================================
-- Medido em 2026-12-07: `coletas` tem status e dados de conferencia, mas nao
-- guarda o protocolo da cotacao que originou a coleta, o id da coleta na
-- transportadora, a janela combinada, nem motorista e placa que a API devolve.
-- Reagendamento e cancelamento nao deixam trilha: o status sobrescreve o
-- anterior e o historico some.
--
-- Regras fechadas de proposito:
--   * `id_coleta_transportadora` unico por transportadora — impede solicitar a
--     mesma coleta duas vezes (idempotencia da etapa 029);
--   * `coletas_eventos` guarda reagendamento, cancelamento e ocorrencia em
--     separado do status atual;
--   * ocorrencia de coleta fica nesta tabela, nao em `ocorrencias` de entrega
--     (o plano pede separacao explicita).
-- =============================================================================

ALTER TABLE public.coletas
  ADD COLUMN IF NOT EXISTS protocolo_cotacao text,
  ADD COLUMN IF NOT EXISTS id_coleta_transportadora text,
  ADD COLUMN IF NOT EXISTS janela_inicio timestamp with time zone,
  ADD COLUMN IF NOT EXISTS janela_fim timestamp with time zone,
  ADD COLUMN IF NOT EXISTS motorista_nome text,
  ADD COLUMN IF NOT EXISTS motorista_telefone text,
  ADD COLUMN IF NOT EXISTS veiculo_placa text,
  ADD COLUMN IF NOT EXISTS payload jsonb;

COMMENT ON COLUMN public.coletas.id_coleta_transportadora IS
  'Identificador da coleta na transportadora (Rodonaves: pickupId). Unico por transportadora.';

CREATE UNIQUE INDEX IF NOT EXISTS coletas_id_transportadora_unico
  ON public.coletas (transportadora_id, id_coleta_transportadora)
  WHERE id_coleta_transportadora IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS coletas_protocolo_cotacao_idx
  ON public.coletas (protocolo_cotacao)
  WHERE protocolo_cotacao IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.coletas_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coleta_id uuid NOT NULL REFERENCES public.coletas(id) ON DELETE CASCADE,
  tipo text NOT NULL,
  status_anterior public.coleta_status,
  status_novo public.coleta_status,
  motivo text,
  janela_inicio timestamp with time zone,
  janela_fim timestamp with time zone,
  ocorrido_em timestamp with time zone NOT NULL DEFAULT now(),
  registrado_por uuid REFERENCES auth.users(id),
  payload jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT coletas_eventos_tipo_valido
    CHECK (tipo IN ('solicitacao', 'reagendamento', 'cancelamento', 'ocorrencia', 'finalizacao', 'conferencia'))
);

COMMENT ON TABLE public.coletas_eventos IS
  'Trilha de reagendamento, cancelamento e ocorrencia das coletas. Etapa 018.';

CREATE INDEX IF NOT EXISTS coletas_eventos_coleta_idx
  ON public.coletas_eventos (coleta_id, ocorrido_em DESC);

ALTER TABLE public.coletas_eventos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read coletas_eventos" ON public.coletas_eventos;
CREATE POLICY "Authenticated can read coletas_eventos"
  ON public.coletas_eventos FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can write coletas_eventos" ON public.coletas_eventos;
CREATE POLICY "Admins can write coletas_eventos"
  ON public.coletas_eventos FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.coletas_eventos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coletas_eventos TO service_role;
