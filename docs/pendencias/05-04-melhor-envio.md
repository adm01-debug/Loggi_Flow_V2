# 5.4 — Integração Melhor Envio parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: supabase/functions/melhor-envio-api/index.ts:60-63 chama resolveMelhorEnvioAmbiente(MELHOR_ENVIO_SANDBOX, SUPABASE_URL) — ambiente decidido no servidor; linhas 79-84 ignoram o `useSandbox` do corpo e só logam quem ainda envia. requireRole confirmado: index.ts:6,48 (`requireRole(req, ["admin","user"])`); PR d9eb3cd (#511) existe. PR 9d8e0cc (#522) existe (etapa 008, ambiente no servidor). User-Agent com e-mail fixo confirmado literalmente em index.ts:95: `"User-Agent": "LogiFlow (adm04@promobrindes.com.br)"`. Contagem de `case "` no switch (linha 102): exatamente 34, enquanto docs/api/openapi.yaml:151 ainda diz `Proxy Melhor Envio (36 endpoints)` — divergência real e verificável.
- **Falta (2026-11-29)**: 1) Ler o e-mail de contato do User-Agent de um secret/env (ex. MELHOR_ENVIO_CONTACT_EMAIL) em vez do fixo em melhor-envio-api/index.ts:95 — decisão do dono sobre qual e-mail expor; 2) corrigir docs/api/openapi.yaml:151 de "36 endpoints" para 34 (contagem real de `case` no switch).
