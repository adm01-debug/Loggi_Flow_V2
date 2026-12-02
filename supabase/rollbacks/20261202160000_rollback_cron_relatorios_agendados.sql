-- Rollback de 20261202160000_cron_relatorios_agendados.sql (ficha 06-03).
-- Tira o job de pg_cron: o relatório volta a sair só quando alguém aperta o
-- botão na tela. Nada de dado é tocado — a ação `run_due` continua existindo na
-- edge function, apenas ninguém a chama sozinho.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'scheduled-reports-run-due') THEN
    PERFORM cron.unschedule('scheduled-reports-run-due');
  END IF;
END $$;

COMMENT ON TABLE public.scheduled_reports IS
  'Relatórios agendados. Sem job de pg_cron: o envio só acontece por ação na tela.';
