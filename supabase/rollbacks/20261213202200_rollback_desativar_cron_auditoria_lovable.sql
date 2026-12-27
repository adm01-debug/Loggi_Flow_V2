-- Rollback da etapa 289 — reativa os cron jobs de auditoria do Lovable antigo.
SELECT cron.alter_job(job_id := jobid, active := true) FROM cron.job WHERE jobid IN (44, 45) AND jobname IN ('migration-delta-pull', 'migration-delta-load');
