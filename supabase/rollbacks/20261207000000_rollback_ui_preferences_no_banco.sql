-- Rollback de supabase/migrations/20261207000000_ui_preferences_no_banco.sql
-- A coluna foi criada nullable e sem default; nenhum objeto depende dela.
-- Nao volta: as preferencias ja salvas por usuario (tema, densidade, acessibilidade,
-- gamificacao). O front volta a usar apenas o localStorage e regrava no proximo acesso
-- quando a coluna existir de novo.
ALTER TABLE public.user_panel_preferences DROP COLUMN IF EXISTS ui_preferences;
