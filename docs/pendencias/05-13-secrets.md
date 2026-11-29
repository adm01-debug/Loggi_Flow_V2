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
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: scripts/ops/set_missing_secrets.sh:24-25 tem exatamente o texto citado sobre ALLOW_TEST_MODE ficar fora do catálogo de propósito; linha 61 ainda diz 'Sem UPSTASH_REDIS_REST__: rate limiting usa fallback em memoria'. docs/agentes/integracoes.md:67 ainda diz '(sem eles o rate limit degrada para memória local)'. supabase/functions/\_shared/rateLimiter.ts linhas 16,39,52,62 usam exclusivamente a tabela rate_limit_logs (grep confirma 'redis'/'Redis' ausentes no arquivo). grep -rl '\_shared/redis' supabase/functions/_/index.ts retornou exatamente lalamove-api, melhor-envio-api e rodonaves-api, confirmando que Redis é só cache de cotação. git log confirma PR #535 (09ae937) 'fix: alinha o catalogo de secrets ao que as functions leem', que é a origem da correção de ALLOW_TEST_MODE; scripts/ops/set-missing-secrets.unit.mjs existe e é referenciado no próprio script (linha 23) e no README (scripts/ops/README.md:65).
- **Falta (2026-11-29)**: Corrigir scripts/ops/set_missing_secrets.sh:61 e docs/agentes/integracoes.md:67 para dizer que Upstash é só cache de cotação (lalamove-api, rodonaves-api, melhor-envio-api) e que o rate limit usa a tabela rate_limit_logs, independente do Redis.
