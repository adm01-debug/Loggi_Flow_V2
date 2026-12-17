-- =============================================================================
-- Etapa 023 — Notificacoes enviadas
-- =============================================================================
-- Medido em 2026-12-07: nao existe tabela de notificacao por envio. Quem foi
-- avisado, por qual canal, com qual gatilho e se deu erro nao fica registrado —
-- nao da para provar aviso enviado nem impedir aviso repetido do mesmo marco.
--
-- Regras fechadas de proposito:
--   * uma linha por (envio, canal, gatilho, destinatario): reenvio do mesmo
--     marco e violacao de unicidade, nao insercao nova;
--   * `status` separa pendente, enviado, falhou e bloqueado por consentimento;
--   * `consentimento` guarda a base legal/opt-out do destinatario no momento do
--     envio, porque a LGPD pede prova do que valia quando o aviso saiu.
-- =============================================================================

CREATE TYPE public.notificacao_canal AS ENUM (
  'whatsapp',
  'email',
  'sms',
  'push',
  'interna'
);

CREATE TYPE public.notificacao_status AS ENUM (
  'pendente',
  'enviado',
  'entregue',
  'lido',
  'falhou',
  'bloqueado'
);

CREATE TABLE IF NOT EXISTS public.notificacoes_envio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  envio_id uuid REFERENCES public.envios_transportadora(id) ON DELETE CASCADE,
  entrega_id uuid REFERENCES public.entregas(id) ON DELETE CASCADE,
  coleta_id uuid REFERENCES public.coletas(id) ON DELETE CASCADE,
  canal public.notificacao_canal NOT NULL,
  gatilho text NOT NULL,
  destinatario text NOT NULL,
  destinatario_tipo text,
  status public.notificacao_status NOT NULL DEFAULT 'pendente',
  erro text,
  provider_id text,
  consentimento boolean NOT NULL DEFAULT false,
  consentimento_fonte text,
  tentativas integer NOT NULL DEFAULT 0,
  proxima_tentativa_em timestamp with time zone,
  enviado_em timestamp with time zone,
  payload jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT notificacoes_envio_vinculo
    CHECK (envio_id IS NOT NULL OR entrega_id IS NOT NULL OR coleta_id IS NOT NULL),
  CONSTRAINT notificacoes_envio_destinatario_tipo
    CHECK (destinatario_tipo IS NULL OR destinatario_tipo IN ('cliente', 'destinatario', 'interno', 'transportadora'))
);

COMMENT ON TABLE public.notificacoes_envio IS
  'Registro de cada aviso enviado por envio/coleta: canal, gatilho, destinatario e erro. Etapa 023.';

CREATE UNIQUE INDEX IF NOT EXISTS notificacoes_envio_marco_unico
  ON public.notificacoes_envio (
    coalesce(envio_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(entrega_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(coleta_id, '00000000-0000-0000-0000-000000000000'::uuid),
    canal,
    gatilho,
    destinatario
  );

CREATE INDEX IF NOT EXISTS notificacoes_envio_pendentes_idx
  ON public.notificacoes_envio (proxima_tentativa_em)
  WHERE status IN ('pendente', 'falhou');

CREATE INDEX IF NOT EXISTS notificacoes_envio_envio_idx
  ON public.notificacoes_envio (envio_id, created_at DESC)
  WHERE envio_id IS NOT NULL;

DROP TRIGGER IF EXISTS notificacoes_envio_updated_at ON public.notificacoes_envio;
CREATE TRIGGER notificacoes_envio_updated_at
  BEFORE UPDATE ON public.notificacoes_envio
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.notificacoes_envio ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read notificacoes_envio" ON public.notificacoes_envio;
CREATE POLICY "Authenticated can read notificacoes_envio"
  ON public.notificacoes_envio FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can write notificacoes_envio" ON public.notificacoes_envio;
CREATE POLICY "Admins can write notificacoes_envio"
  ON public.notificacoes_envio FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.notificacoes_envio TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notificacoes_envio TO service_role;
