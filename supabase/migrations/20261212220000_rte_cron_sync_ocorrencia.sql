-- Migration: 20261212220000_rte_cron_sync_ocorrencia
-- Etapa 051 (crons de sincronização) + etapa 055 (varredura por data de
-- ocorrência) do plano de transportadoras.
--
-- Antes existia só o health-check do gateway: nenhum cron sincronizava o
-- rastreio, então a trilha do frete só era atualizada quando alguém abria o
-- painel. O cron abaixo roda a cada 30 min em horário comercial e de hora em
-- hora fora dele (R14) e usa `modo: "ocorrencia"`: varre a data de ocorrência
-- das últimas 48h e reprocessa apenas os envios que apareceram, o que pega um
-- reagendamento de frete antigo no mesmo dia sem consultar a base inteira.
--
-- Horário comercial = 11h–21h UTC em dias úteis (08h–18h em Brasília). Fora
-- dele e nos fins de semana a cadência cai para 1 h.

DO $$
DECLARE _j text;
BEGIN
  FOR _j IN SELECT unnest(ARRAY[
    'rte-sync-tracking-comercial',
    'rte-sync-tracking-fora-comercial',
    'rte-sync-tracking-fim-de-semana'
  ]) LOOP
    PERFORM cron.unschedule(_j) WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname=_j);
  END LOOP;
END $$;

SELECT cron.schedule('rte-sync-tracking-comercial', '*/30 11-21 * * 1-5', $cron$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='project_url') || '/functions/v1/rodonaves-api',
    headers := json_build_object('Content-Type','application/json','apikey',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'))::jsonb,
    body := '{"action":"sync-tracking","modo":"ocorrencia","diasJanela":2}'::jsonb
  );
$cron$);

SELECT cron.schedule('rte-sync-tracking-fora-comercial', '0 0-10,22-23 * * 1-5', $cron$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='project_url') || '/functions/v1/rodonaves-api',
    headers := json_build_object('Content-Type','application/json','apikey',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'))::jsonb,
    body := '{"action":"sync-tracking","modo":"ocorrencia","diasJanela":2}'::jsonb
  );
$cron$);

SELECT cron.schedule('rte-sync-tracking-fim-de-semana', '0 * * * 0,6', $cron$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='project_url') || '/functions/v1/rodonaves-api',
    headers := json_build_object('Content-Type','application/json','apikey',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'))::jsonb,
    body := '{"action":"sync-tracking","modo":"ocorrencia","diasJanela":2}'::jsonb
  );
$cron$);
