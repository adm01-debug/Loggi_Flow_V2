-- Rollback de supabase/migrations/20261202150000_produtor_performance_metrics.sql
--
-- Se o cron tiver sido agendado, desagende ANTES:
--   SELECT cron.unschedule('performance-metrics-weekly');
--
-- ATENÇÃO: isto remove o produtor, **não** as linhas já calculadas em
-- performance_metrics. Para voltar ao estado original (tabela vazia), apague as
-- linhas de propósito, sabendo que é perda de dado:
--   DELETE FROM public.performance_metrics WHERE entity_type = 'carrier';

DROP FUNCTION IF EXISTS public.rebuild_performance_metrics(date);
