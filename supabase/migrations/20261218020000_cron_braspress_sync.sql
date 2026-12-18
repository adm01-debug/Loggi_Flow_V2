-- Etapa 071 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS — cron do rastreio.
--
-- PROBLEMA MEDIDO (2026-12-18): a `braspress-sync` existe e funciona desde
-- 2026-12-13 (Fase 5), mas **nenhum job a chama**. Varredura em
-- `supabase/migrations/*.sql` por `cron.schedule`: nenhum dos jobs cita
-- `braspress-sync`. Sem agendamento, o rastreio Braspress só anda quando
-- alguém aperta o botão "atualizar agora" (etapa 090) — a fila, a janela de 90
-- dias e o `saiDaFila` existem para um ciclo que nunca rodava.
--
-- O QUE ENTRA (só agendamento; nenhuma tabela, coluna ou função é criada):
--   1. `braspress-sync-comercial`        — a cada 30 min, 11-21 UTC (8-18 BRT), seg-sex;
--   2. `braspress-sync-fora-comercial`   — de 2 em 2 h fora do horário comercial, seg-sex;
--   3. `braspress-sync-fim-de-semana`    — de 2 em 2 h, sábado e domingo.
--
-- Cadência da etapa 071 ("a cada 30 min no horário comercial, 2 h fora"). O
-- lote é limitado pela própria function (`LOTE_PADRAO` = 50, teto 200) e
-- `decidirConsulta` tira da fila quem já fechou, então a conta de chamadas na
-- Braspress é limitada pela fila real, não pela frequência do job.
--
-- Headers: os mesmos três que os crons `rte-sync-tracking-*` já usam
-- (20261214014400_rte_cron_sync_auth.sql), com os segredos que já existem no
-- Vault — `project_url`, `anon_key`, `internal_fn_secret`. O
-- `x-internal-secret` faz `requireInternalSecret(req)` passar, então a function
-- trata a chamada como interna e não exige sessão de usuário.
--
-- Minutos 3/33 (e não 0/30) pelo mesmo motivo dos outros jobs do projeto: no
-- minuto 0 a fila do pg_cron acumula.
--
-- IDEMPOTENTE: se o job já existe, é desagendado e reagendado com este comando.
--
-- Rollback: supabase/rollbacks/20261218020000_rollback_cron_braspress_sync.sql

DO $$
DECLARE
  _comando text;
  _jobs text[][] := ARRAY[
    ['braspress-sync-comercial', '3,33 11-21 * * 1-5'],
    ['braspress-sync-fora-comercial', '3 0-10/2,22 * * 1-5'],
    ['braspress-sync-fim-de-semana', '3 */2 * * 0,6']
  ];
  _i int;
BEGIN
  _comando := $cron$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='project_url') || '/functions/v1/braspress-sync',
    headers := json_build_object('Content-Type','application/json','apikey',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'),'Authorization','Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'),'x-internal-secret',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='internal_fn_secret'))::jsonb,
    body := '{}'::jsonb
  );
$cron$;

  FOR _i IN 1..array_length(_jobs, 1) LOOP
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = _jobs[_i][1]) THEN
      PERFORM cron.unschedule(_jobs[_i][1]);
    END IF;
    PERFORM cron.schedule(_jobs[_i][1], _jobs[_i][2], _comando);
  END LOOP;
END $$;
