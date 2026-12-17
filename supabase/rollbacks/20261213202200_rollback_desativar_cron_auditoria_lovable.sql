-- Rollback da etapa 289 — reativa os cron jobs de auditoria do Lovable antigo.
UPDATE cron.job SET active = true WHERE jobid IN (44, 45) AND jobname IN ('migration-delta-pull', 'migration-delta-load');
