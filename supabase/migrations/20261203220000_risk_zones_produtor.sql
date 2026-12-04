-- =============================================================================
-- Zonas de risco do mapa passam a existir (ficha docs/pendencias/05-09)
-- =============================================================================
-- Medido em 2026-12-03: `risk_zones` tinha 0 linhas, só a policy de SELECT e
-- NENHUM escritor (nem edge function, nem front). A camada de risco do mapa
-- (MapaRotas -> MapboxMap) existia e nunca desenhava nada: consumidor sem
-- produtor, alimentada por 2 zonas fixas em `src/pages/MapaRotas.tsx`.
--
-- O que esta migration faz:
--   1. Unicidade por coordenada (o upsert do produtor usa ON CONFLICT
--      (center_lat, center_lng)) e índice de validade.
--   2. Cron `risk-zones-sync` de 30 em 30 min chamando a function
--      `sync-risk-zones`, que consulta o OpenWeather dos pontos das rotas
--      abertas e grava as zonas com `expires_at`.
--
-- A constraint `risk_zones_severity_check` já aceita low/medium/high/critical
-- (conferido em produção) e NÃO é mexida aqui.
--
-- Escrita continua só pelo service_role (a function): nenhuma policy de INSERT
-- para `authenticated`, então o app não consegue forjar zona de risco.
--
-- Pré-requisitos: Vault com `project_url`, `anon_key` e `internal_fn_secret`
-- (os mesmos dos jobs existentes) e a function `sync-risk-zones` deployada.
-- Sem `OPENWEATHER_API_KEY` a function responde `clima_indisponivel` e não grava
-- nada: nenhuma zona fantasma.
-- =============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS risk_zones_coordenada_key
  ON public.risk_zones (center_lat, center_lng);

CREATE INDEX IF NOT EXISTS risk_zones_expira_idx
  ON public.risk_zones (expires_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'risk-zones-sync') THEN
    PERFORM cron.unschedule('risk-zones-sync');
  END IF;

  PERFORM cron.schedule(
    'risk-zones-sync',
    '7,37 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/sync-risk-zones',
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
