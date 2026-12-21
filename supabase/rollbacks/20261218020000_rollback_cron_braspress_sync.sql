-- Rollback de 20261218020000_cron_braspress_sync.sql (etapa 071).
--
-- Desagenda os três jobs do rastreio Braspress. Nada mais é tocado: a migration
-- original só agendou, não criou tabela, coluna nem função.
--
-- Efeito de reverter: o rastreio Braspress volta a só andar quando alguém usa o
-- botão "atualizar agora" (etapa 090) — a trilha para de se atualizar sozinha.

DO $$
DECLARE
  _jobs text[] := ARRAY[
    'braspress-sync-comercial',
    'braspress-sync-fora-comercial',
    'braspress-sync-fim-de-semana'
  ];
  _i int;
BEGIN
  FOR _i IN 1..array_length(_jobs, 1) LOOP
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = _jobs[_i]) THEN
      PERFORM cron.unschedule(_jobs[_i]);
    END IF;
  END LOOP;
END $$;
