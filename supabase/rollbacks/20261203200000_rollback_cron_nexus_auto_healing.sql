-- Rollback de 20261203200000_cron_nexus_auto_healing.sql (ficha 10-08, item b).
-- Desagenda a auto-cura. Com isto `nexus-auto-healing` volta a não ser chamada
-- por ninguém (nem cron, nem front) — o reparo de "entregue sem data efetiva"
-- e "coletada sem data de recebimento" volta a não acontecer sozinho.
-- Nenhum dado é tocado: a função continua deployada; só deixa de ser agendada.
SELECT cron.unschedule('nexus-auto-healing-daily')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'nexus-auto-healing-daily'
);