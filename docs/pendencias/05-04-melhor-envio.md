# 5.4 — Integração Melhor Envio parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: PARCIAL — contagem corrigida (2026-12-02); e-mail de contato do User-Agent segue com o dono
- **Evidência (2026-11-29)**: supabase/functions/melhor-envio-api/index.ts:60-63 chama resolveMelhorEnvioAmbiente(MELHOR_ENVIO_SANDBOX, SUPABASE_URL) — ambiente decidido no servidor; linhas 79-84 ignoram o `useSandbox` do corpo e só logam quem ainda envia. requireRole confirmado: index.ts:6,48 (`requireRole(req, ["admin","user"])`); PR d9eb3cd (#511) existe. PR 9d8e0cc (#522) existe (etapa 008, ambiente no servidor). User-Agent com e-mail fixo confirmado literalmente em index.ts:95: `"User-Agent": "LogiFlow (adm04@promobrindes.com.br)"`. Contagem de `case "` no switch (linha 102): exatamente 34, enquanto docs/api/openapi.yaml:151 ainda diz `Proxy Melhor Envio (36 endpoints)` — divergência real e verificável.
- **Falta (2026-11-29)**: 1) Ler o e-mail de contato do User-Agent de um secret/env (ex. MELHOR_ENVIO_CONTACT_EMAIL) em vez do fixo em melhor-envio-api/index.ts:95 — decisão do dono sobre qual e-mail expor; 2) corrigir docs/api/openapi.yaml:151 de "36 endpoints" para 34 (contagem real de `case` no switch).

## Execução (2026-12-02) — item 2 RESOLVIDO

`docs/api/openapi.yaml` dizia "Proxy Melhor Envio (36 endpoints)". Medido com
`grep -oE 'case "[a-zA-Z]+"' supabase/functions/melhor-envio-api/index.ts | wc -l` → **34**. Corrigido,
com o comando no próprio texto para a próxima conferência.

**Falta (do dono)**: item 1 — ler o e-mail de contato do `User-Agent` de um secret
(`MELHOR_ENVIO_CONTACT_EMAIL`) em vez do fixo em `melhor-envio-api/index.ts:95`. Qual e-mail expor
publicamente é decisão do dono.

Nesta execução o hook ganhou de graça: `useMelhorEnvio.tsx` passou a avisar quando o circuit breaker
está aberto (ficha 07-10) e o estado compartilhado saiu para `src/hooks/logistics/melhorEnvioStore.ts`,
pagando 2 avisos de lint (`react-hooks/globals` e `max-lines`).
