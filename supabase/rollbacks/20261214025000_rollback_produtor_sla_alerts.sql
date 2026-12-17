-- Rollback de supabase/migrations/20261214025000_produtor_sla_alerts.sql
--
-- Devolve o estado anterior: sem o produtor de sla_alerts. As linhas já produzidas ficam
-- (são dado real do painel); apague-as à parte se quiser voltar ao 0 anterior:
--   DELETE FROM public.sla_alerts;

DROP FUNCTION IF EXISTS public.rebuild_sla_alerts();