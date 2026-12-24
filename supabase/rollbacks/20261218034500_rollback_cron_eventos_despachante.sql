-- Rollback de 20261218034500_cron_eventos_despachante.sql.
--
-- Desagenda o job do despachante. Nada mais precisa voltar: a migration só
-- criou agendamento — nenhuma tabela, coluna, função ou política foi tocada.
-- Depois disto o barramento volta ao estado anterior: os gatilhos continuam
-- publicando e nada entrega a outbox.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'eventos-despachante-1m') THEN
    PERFORM cron.unschedule('eventos-despachante-1m');
  END IF;
END $$;
