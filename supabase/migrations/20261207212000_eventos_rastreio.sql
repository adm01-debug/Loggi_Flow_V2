-- =============================================================================
-- Etapa 015 — Eventos de rastreio de qualquer transportadora
-- =============================================================================
-- Medido em 2026-12-07: o rastreio da Rodonaves grava no payload da Edge
-- Function e em `ocorrencias`; Lalamove grava `rastreamento_historico` com
-- colunas exclusivas (`lalamove_order_id`, `driver_*`, lat/long). Nao existe
-- uma trilha comum: comparar o mesmo frete entre transportadoras (R16) e
-- calcular atraso em dias uteis (etapa 060) exige uma tabela unica.
--
-- Regras fechadas de proposito:
--   * particionada por mes em `ocorrido_em`, como `rastreamento_historico`;
--   * `codigo_original` guarda o codigo cru; `codigo_normalizado` e `fase`
--     vem do dicionario (tabela `codigos_rastreio`, etapa 016);
--   * `raw` guarda o evento inteiro para auditoria e reprocessamento;
--   * unicidade por envio + data + codigo para o sync poder rodar duas vezes
--     sem duplicar trilha.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.eventos_rastreio (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  envio_id uuid NOT NULL REFERENCES public.envios_transportadora(id) ON DELETE CASCADE,
  ocorrido_em timestamp with time zone NOT NULL,
  codigo_original text NOT NULL,
  codigo_normalizado text,
  fase text,
  descricao text,
  motivo text,
  nova_data timestamp with time zone,
  fonte text NOT NULL,
  raw jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (id, ocorrido_em)
) PARTITION BY RANGE (ocorrido_em);

COMMENT ON TABLE public.eventos_rastreio IS
  'Trilha de eventos de rastreio de qualquer transportadora, particionada por mes. Etapa 015.';
COMMENT ON COLUMN public.eventos_rastreio.fonte IS
  'Origem do evento: rodonaves-tracking, rodonaves-webhook, lalamove-webhook, melhor-envio, manual...';
COMMENT ON COLUMN public.eventos_rastreio.fase IS
  'Fase canonica resolvida pelo dicionario `codigos_rastreio` (etapa 016).';

-- Particoes do ano corrente e do proximo (o cron da etapa 051 cria as futuras).
DO $$
DECLARE
  v_inicio date := date_trunc('month', now() - interval '1 month')::date;
  v_nome text;
BEGIN
  FOR i IN 0..13 LOOP
    v_nome := 'eventos_rastreio_y' || to_char(v_inicio + (i || ' month')::interval, 'YYYYMM');
    EXECUTE format(
      'CREATE TABLE IF NOT EXISTS public.%I PARTITION OF public.eventos_rastreio FOR VALUES FROM (%L) TO (%L)',
      v_nome,
      v_inicio + (i || ' month')::interval,
      v_inicio + ((i + 1) || ' month')::interval
    );
  END LOOP;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS eventos_rastreio_unico
  ON public.eventos_rastreio (envio_id, ocorrido_em, codigo_original);

CREATE INDEX IF NOT EXISTS eventos_rastreio_envio_idx
  ON public.eventos_rastreio (envio_id, ocorrido_em DESC);

CREATE INDEX IF NOT EXISTS eventos_rastreio_fase_idx
  ON public.eventos_rastreio (fase)
  WHERE fase IS NOT NULL;

ALTER TABLE public.eventos_rastreio ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read eventos_rastreio" ON public.eventos_rastreio;
CREATE POLICY "Authenticated can read eventos_rastreio"
  ON public.eventos_rastreio FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can write eventos_rastreio" ON public.eventos_rastreio;
CREATE POLICY "Admins can write eventos_rastreio"
  ON public.eventos_rastreio FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.eventos_rastreio TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.eventos_rastreio TO service_role;
