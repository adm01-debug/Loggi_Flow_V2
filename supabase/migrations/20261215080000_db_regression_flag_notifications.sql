-- Ficha #22: o monitor de regressao de query (edge db-regression-monitor, cron
-- a cada 15min) nao fazia nada, por tres motivos:
--   1. a flag `db_regression_alerts_enabled` nunca foi criada, e flag ausente
--      conta como desligada -> o cron saia em `skipped: "disabled"`. Ela e
--      criada aqui e pode ser desligada depois sem deploy.
--   2. o log tatico inseria colunas module/level em nexus_tactical_logs, que
--      tem type/message -> todo insert era rejeitado (corrigido na edge).
--   3. a notificacao repetia a cada rodada. Agora so entra o queid ainda nao
--      avisado nas ultimas 24h; este indice deixa a consulta de deduplicacao
--      barata.
insert into public.feature_flags (key, is_enabled, description)
values (
  'db_regression_alerts_enabled',
  true,
  'Monitor de regressoes de query (cron 15min): grava log tatico e notifica admins'
)
on conflict (key) do nothing;

create index if not exists idx_notifications_db_regression_recente
  on public.notifications (type, created_at desc)
  where metadata ? 'event';
