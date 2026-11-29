# 7.12 — health não checa auth

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: supabase/functions/health/index.ts:38-40 ainda faz `await supabaseClient.auth.getSession()` (chamada local ao client, sem rede real) e grava `checks.auth = { status: 'healthy' }` sem nenhuma condição; :53 usa esse valor fixo para decidir o 200/503 em :54. Único PR que tocou o arquivo desde 99ca866 foi d9eb3cd (#511), que só parou de vazar `dbError.message` em :31-35 — não mexeu no bloco de auth. supabase/functions/health-check/index.ts:32-43 já tem a sonda correta: `fetch(`${supabaseUrl}/auth/v1/health`, { headers:{apikey:...}, signal: AbortSignal.timeout(5000) })`. grep por chamadores de `health` (distinto de `health-check`) em src/, .github/ e scripts/ não achou nada, então o efeito real de produção (quem lê esse endpoint) permanece NÃO VERIFICADO.
- **Falta (2026-11-29)**: Trocar health/index.ts:38-43 pela mesma sonda fetch('/auth/v1/health') de health-check/index.ts:32-43, e redeployar via deploy-functions.yml. Alternativa de escopo: aposentar `health`, que duplica `health-check`.
