-- `service_role` roda jobs administrativos do cron (regressao de queries, rollback/WAL,
-- relatorios). A migration de 2026-07-12 (Sprint 32) definiu 60s, mas o valor em producao
-- e 120s desde entao — os jobs longos estouravam no meio e o erro virava "sem regressao".
-- Esta migration alinha o valor versionado ao real: banco recriado do zero nasce igual
-- a producao. Idempotente por natureza (ALTER ROLE SET sobrescreve).
ALTER ROLE service_role SET statement_timeout = '120s';
