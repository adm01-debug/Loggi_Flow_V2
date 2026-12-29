-- =============================================================================
-- Etapa 289 (correcao) — Desativar o cron de auditoria do Lovable com alter_job
-- =============================================================================
-- A migration 20261213202200 nao conseguiu desativar os jobs 44 e 45: fazia
--   UPDATE cron.job SET active = false ...
-- e o papel `postgres` nao tem UPDATE em cron.job — o Supabase responde com
-- erro 42501 (permission denied). Efeito pratico: os dois jobs continuaram
-- ativos, chamando audit_tmp.delta_pull()/delta_load() a cada 6h e 5 min contra
-- o projeto Supabase antigo do Lovable (hgicfqjayrjurivtygqf), com a
-- credencial guardada em audit_tmp.cfg.src_service_key.
--
-- A migration ja aplicada nao pode ser editada (guarda
-- check-migrations-da-main.mjs). Esta faz o mesmo por cron.alter_job, que e
-- SECURITY DEFINER e nao exige UPDATE direto na tabela. So marca active=false:
-- nao apaga o job nem a funcao, reversivel pelo rollback.
--
-- SECURITY DEFINER justificado: cron.alter_job e SECURITY DEFINER no schema
-- `cron`; chamamos a funcao como o proprio `postgres`, sem conceder UPDATE em
-- `cron.job` a ninguem. A checagem de permissao que o UPDATE exigia continua no
-- owner da funcao.
-- =============================================================================

SELECT cron.alter_job(job_id := jobid, active := false)
FROM cron.job
WHERE jobid IN (44, 45)
  AND jobname IN ('migration-delta-pull', 'migration-delta-load');