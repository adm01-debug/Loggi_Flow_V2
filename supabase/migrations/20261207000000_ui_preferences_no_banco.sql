-- Etapa 192: preferências de interface (tema, densidade, acessibilidade, gamificação)
-- saem do localStorage e passam a acompanhar o usuário entre navegadores.
-- Uma linha por usuário, no mesmo padrão de `user_panel_preferences` (que guarda as metas de SLA).
ALTER TABLE public.user_panel_preferences
  ADD COLUMN IF NOT EXISTS ui_preferences JSONB;

COMMENT ON COLUMN public.user_panel_preferences.ui_preferences IS
  'Preferências de interface do usuário (tema, densidade, acessibilidade, gamificação). NULL = nunca salvo.';
