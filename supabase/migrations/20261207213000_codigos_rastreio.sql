-- =============================================================================
-- Etapa 016 — Dicionario de codigos no banco
-- =============================================================================
-- Medido em 2026-12-07: os mapas de codigo vivem em
-- `supabase/functions/_shared/rodonaves-events.ts` (EventCode 0/1/1.1/2/3/6,
-- ProcedaCode 2..12, StepCode 1/204/205/206/209). Codigo desconhecido cai em
-- "desconhecido" e some — nao aparece em tela nenhuma, entao um codigo novo da
-- transportadora passa meses invisivel e o frete fica "em transito" para sempre.
--
-- Regras fechadas de proposito:
--   * uma linha por (transportadora, sistema, codigo);
--   * `fase` usa as fases canonicas de `rodonaves-events.ts` (a matriz da
--     etapa 028 estende);
--   * `conhecido = false` marca codigo visto mas ainda nao classificado: a tela
--     de pendencias da etapa 195 lista esses em vez de silenciar;
--   * a carga inicial reproduz exatamente o que o codigo ja decide hoje, para
--     banco e normalizador nao divergirem.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.codigos_rastreio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transportadora text NOT NULL,
  sistema text NOT NULL,
  codigo text NOT NULL,
  fase text,
  categoria text,
  severidade text NOT NULL DEFAULT 'info',
  rotulo text,
  conhecido boolean NOT NULL DEFAULT true,
  observacoes text,
  first_seen_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT codigos_rastreio_sistema_valido
    CHECK (sistema IN ('event', 'step', 'proceda', 'proprio')),
  CONSTRAINT codigos_rastreio_severidade_valida
    CHECK (severidade IN ('info', 'atencao', 'critico'))
);

COMMENT ON TABLE public.codigos_rastreio IS
  'Dicionario de codigos de rastreio por transportadora e sistema de origem. Etapa 016.';
COMMENT ON COLUMN public.codigos_rastreio.conhecido IS
  'false = codigo observado na API mas ainda nao classificado; aparece na tela de pendencias.';

CREATE UNIQUE INDEX IF NOT EXISTS codigos_rastreio_unico
  ON public.codigos_rastreio (transportadora, sistema, codigo);

CREATE INDEX IF NOT EXISTS codigos_rastreio_pendentes_idx
  ON public.codigos_rastreio (transportadora)
  WHERE conhecido = false;

DROP TRIGGER IF EXISTS codigos_rastreio_updated_at ON public.codigos_rastreio;
CREATE TRIGGER codigos_rastreio_updated_at
  BEFORE UPDATE ON public.codigos_rastreio
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.codigos_rastreio ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read codigos_rastreio" ON public.codigos_rastreio;
CREATE POLICY "Authenticated can read codigos_rastreio"
  ON public.codigos_rastreio FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can write codigos_rastreio" ON public.codigos_rastreio;
CREATE POLICY "Admins can write codigos_rastreio"
  ON public.codigos_rastreio FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.codigos_rastreio TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.codigos_rastreio TO service_role;

-- Carga inicial: espelho exato de
-- supabase/functions/_shared/rodonaves-events.ts (EVENT_CODE_PHASE,
-- PROCEDA_EXCEPTION, STEP_CODE_PHASE). Reexecutavel.
INSERT INTO public.codigos_rastreio
  (transportadora, sistema, codigo, fase, categoria, severidade, rotulo)
VALUES
  ('rodonaves', 'event', '0',    'coletado',     NULL, 'info',  'Coletado pela transportadora'),
  ('rodonaves', 'event', '1',    'transferencia', NULL, 'info', 'Em transferencia'),
  ('rodonaves', 'event', '1.1',  'distribuicao', NULL, 'info',  'Em distribuicao'),
  ('rodonaves', 'event', '2',    'no_destino',   NULL, 'info',  'Na unidade de destino'),
  ('rodonaves', 'event', '3',    'em_rota',      NULL, 'info',  'Em rota de entrega'),
  ('rodonaves', 'event', '6',    'entregue',     NULL, 'info',  'Entrega finalizada'),
  ('rodonaves', 'proceda', '0',  NULL, NULL,             'info',  'Operacional'),
  ('rodonaves', 'proceda', '1',  NULL, NULL,             'info',  'Operacional'),
  ('rodonaves', 'proceda', '2',  NULL, 'tentativa',                 'atencao', 'Tentativa de entrega sem sucesso'),
  ('rodonaves', 'proceda', '3',  NULL, 'recusa',                    'atencao', 'Recusa do destinatario'),
  ('rodonaves', 'proceda', '4',  NULL, 'estabelecimento_fechado',   'atencao', 'Estabelecimento fechado'),
  ('rodonaves', 'proceda', '5',  NULL, 'endereco_nao_localizado',   'atencao', 'Endereco nao localizado'),
  ('rodonaves', 'proceda', '6',  NULL, 'pessoa_nao_localizada',     'atencao', 'Pessoa nao localizada'),
  ('rodonaves', 'proceda', '7',  NULL, 'aguardando_retirada',       'atencao', 'Aguardando retirada no balcao'),
  ('rodonaves', 'proceda', '8',  NULL, 'avaria',                    'critico', 'Avaria na mercadoria'),
  ('rodonaves', 'proceda', '9',  NULL, 'extravio',                  'critico', 'Extravio'),
  ('rodonaves', 'proceda', '10', NULL, 'reagendado',                'atencao', 'Entrega reagendada'),
  ('rodonaves', 'proceda', '11', NULL, 'devolucao',                 'critico', 'Devolvido ao remetente'),
  ('rodonaves', 'proceda', '12', NULL, 'parcial',                   'atencao', 'Entrega parcial'),
  ('rodonaves', 'proceda', '98', NULL, NULL,             'info',  'Operacional'),
  ('rodonaves', 'proceda', '99', NULL, NULL,             'info',  'Operacional'),
  ('rodonaves', 'step', '1',   'entregue',     NULL, 'info', 'Entrega finalizada'),
  ('rodonaves', 'step', '204', 'coletado',     NULL, 'info', 'Coletado pela transportadora'),
  ('rodonaves', 'step', '205', 'transferencia', NULL, 'info', 'Em transferencia'),
  ('rodonaves', 'step', '206', 'em_rota',      NULL, 'info', 'Em rota de entrega'),
  ('rodonaves', 'step', '209', 'no_destino',   NULL, 'info', 'Na unidade de destino')
ON CONFLICT (transportadora, sistema, codigo) DO UPDATE
  SET fase = EXCLUDED.fase,
      categoria = EXCLUDED.categoria,
      severidade = EXCLUDED.severidade,
      rotulo = EXCLUDED.rotulo,
      conhecido = true,
      updated_at = now();
