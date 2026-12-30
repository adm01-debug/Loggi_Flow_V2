-- Rollback de 20261228233000_desativar_cron_auditoria_lovable_alter_job.sql.
--
-- Reativa os jobs 44 e 45 (`migration-delta-pull` e `migration-delta-load`).
-- O estado anterior tinha os dois ativos, porque a migration original falhou com
-- 42501 ao tentar UPDATE cron.job. Desfazer esta correcao volta exatamente a
-- esse estado.
SELECT cron.alter_job(job_id := jobid, active := true)
FROM cron.job
WHERE jobid IN (44, 45)
  AND jobname IN ('migration-delta-pull', 'migration-delta-load');