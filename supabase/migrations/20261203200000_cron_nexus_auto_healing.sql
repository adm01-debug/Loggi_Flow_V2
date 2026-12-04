-- =============================================================================
-- Auto-cura passa a rodar sozinha (ficha docs/pendencias/10-08, item b)
-- =============================================================================
-- Medido em 2026-12-03: `cron.job` tem jobs para 3 das 9 functions de
-- observabilidade (db-regression-monitor, db-health-snapshot,
-- db-health-weekly-report). `nexus-auto-healing` — a única delas que REPARA dado
-- de negócio (entrega "entregue" sem data efetiva, coleta coletada sem data de
-- recebimento) — nunca era chamada por ninguém: nem cron, nem front
-- (grep em src/ não tem nenhum `.functions.invoke('nexus-auto-healing')`). Ou
-- seja, o reparo existia escrito e desligado.
--
-- O que esta migration faz: agenda `nexus-auto-healing-daily` (diário, 05:22).
-- Por quê diário e não de hora em hora: os reparos são derivados de `updated_at`,
-- então quem chega depois corrige o mesmo campo — rodar mais vezes só multiplica
-- chamadas de edge function sem corrigir nada a mais. 05:22 fica fora da janela
-- dos jobs 89-94/99 (minuto 0) e antes do relatório semanal (job 91, segunda).
--
-- Pré-requisito: Vault com `project_url`, `anon_key` e `internal_fn_secret`
-- (os mesmos jobs 89/90/91 já usam) e a function `nexus-auto-healing` deployada
-- com a guarda de método (só POST executa reparo). Se a function ainda não tiver
-- sido deployada, o job só aparece como erro em `cron.job_run_details` — nada em
-- `entregas`/`coletas` é corrompido.
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nexus-auto-healing-daily') THEN
    PERFORM cron.unschedule('nexus-auto-healing-daily');
  END IF;

  PERFORM cron.schedule(
    'nexus-auto-healing-daily',
    '22 5 * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/nexus-auto-healing',
        headers := json_build_object(
          'Content-Type', 'application/json',
          'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key'),
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key'),
          'x-internal-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_fn_secret')
        )::jsonb,
        body := '{}'::jsonb
      );
    $cron$
  );
END $$;