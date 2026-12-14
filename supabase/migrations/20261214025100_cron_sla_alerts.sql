-- Ficha: docs/pendencias/09-03-performance-metrics.md
--
-- PROBLEMA MEDIDO: `public.sla_alerts` tinha leitores e nenhum produtor. A função
-- `public.rebuild_sla_alerts()` entra na migration 20261214025000_produtor_sla_alerts.sql —
-- e função sem agendamento é função que nunca roda (foi exatamente o que aconteceu com
-- `rebuild_performance_metrics`, cujo `cron.schedule` ficou comentado até alguém agendar à mão).
--
-- O QUE ENTRA (só agendamento + primeira rodada; nenhuma tabela/coluna é criada):
--   1. `sla-alerts-30m` — a cada 30 min (minutos 7 e 37), produz e fecha `sla_alerts`;
--   2. uma rodada imediata de `rebuild_sla_alerts()` para a tabela não nascer vazia.
--
-- NÃO reagenda `performance-metrics-weekly`: ele já existe em produção desde 2026-12-03
-- (job documentado no fechamento da ficha 09-03). Tocar nele aqui seria mexer no que funciona.
--
-- Cadência do SLA: 30 min porque um alerta de prazo só muda de estado em horas, e a varredura
-- passa pela tabela de entregas inteira — a cada minuto seriam 1.440 varreduras/dia sem ganho.
-- Minutos 7/37 para não cair no minuto 0, onde a fila do pg_cron acumula (mesmo motivo dos jobs
-- 89-94, 99 e do probe de 5 min).
--
-- Rollback: supabase/rollbacks/20261214025100_rollback_cron_sla_alerts.sql

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sla-alerts-30m') THEN
    PERFORM cron.unschedule('sla-alerts-30m');
  END IF;
  PERFORM cron.schedule(
    'sla-alerts-30m',
    '7,37 * * * *',
    $cron$SELECT public.rebuild_sla_alerts();$cron$
  );
END $$;

SELECT public.rebuild_sla_alerts();