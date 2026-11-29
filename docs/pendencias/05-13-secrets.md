# 5.13 — Secrets parciais

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — `ALLOW_TEST_MODE`: a exclusão do catálogo agora é explícita e justificada
  (`scripts/ops/set_missing_secrets.sh:24-25` "Ficam de fora de proposito ... `ALLOW_TEST_MODE` ... nao se
  define em producao"); o catálogo é conferido contra o código por
  `scripts/ops/set-missing-secrets.unit.mjs` (PR #535, `09ae937`). Upstash: a afirmação falsa continua em
  `scripts/ops/set_missing_secrets.sh:61` ("Sem `UPSTASH_REDIS_REST_*`: rate limiting usa fallback em
  memória") e em `docs/agentes/integracoes.md:67` ("sem eles o rate limit degrada para memória local"), mas
  `supabase/functions/_shared/rateLimiter.ts:16,39,52,62` usa só a tabela `rate_limit_logs`; `_shared/
  redis.ts` só é importado por `lalamove-api`, `rodonaves-api` e `melhor-envio-api` (cache de cotação).
  **Falta**: corrigir `scripts/ops/set_missing_secrets.sh:61` e `docs/agentes/integracoes.md:67` para dizer
  que Upstash é só cache de cotação (`lalamove-api`, `rodonaves-api`, `melhor-envio-api`) e que o rate limit
  usa a tabela `rate_limit_logs`, independente do Redis.
- **Status**: 2026-11-29 (reauditoria independente, confere com a classificação anterior) — PARCIAL:
  `ALLOW_TEST_MODE` agora fica fora do catálogo de propósito e documentado
  (`set_missing_secrets.sh:24-25`); segue falso que sem Upstash o rate limit usa memória
  (`set_missing_secrets.sh:61`, `integracoes.md:67` vs `rateLimiter.ts:39` = `rate_limit_logs`).
