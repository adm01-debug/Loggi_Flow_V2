# 6.6 — Auto-cura automática por pg_cron

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: integracoes.md:69.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO no documento (2026-12-02); automação real = decisão do dono
- **Evidência (2026-11-29)**: docs/contexto/supabase/cron.md (snapshot ao vivo, 29 jobs listados) não tem nenhuma linha chamando nexus-auto-healing, execute-protocol, ingest-biosync, webhook-status, health ou health-check (grep confirmou 0 ocorrências desses nomes); os únicos HTTP cron são db-regression-monitor, db-health-snapshot, db-health-weekly-report, accuracy-meta-monitor, accuracy-weekly-digest, rte-gateway-health-check (via rodonaves-api) e predict-delays-scheduled. Chamadores reais confirmados lendo o código: src/components/common/RealtimeStatus.tsx:43 invoca 'nexus-auto-healing' dentro de handleQuickAudit (botão manual); src/components/dashboard/LogisticsMapWidget.tsx:1063-1065 invoca 'execute-protocol' num onAction de UI; src/hooks/integrations/useClientWebhooks.tsx:132 invoca 'webhook-status' numa mutation. A RPC execute_nexus_protocol (docs/contexto/supabase/functions/public/execute_nexus_protocol__4529f843a78b8e14.sql, lida por completo) só faz INSERT em nexus_tactical_logs e retorna success:true sem executar nada. docs/agentes/integracoes.md:69 (lido) ainda lista as 9 functions, incluindo essas, como '(chamadas por pg_cron)'. PRs #372/#382/#384 tocaram execute-protocol só para tirar mensagem de erro interna/CORS, não para dar cron ou efeito real (confirmado pelos títulos: 'execute-protocol nao devolve mais o erro do Postgres', 'tira a mensagem interna do erro de 11 funcoes', 'onda 5 de CORS').
- **Falta (2026-11-29)**: Igual à ficha: decisão do dono entre agendar via cron real essas functions (com x-internal-secret) e dar efeito real a execute_nexus_protocol, ou corrigir integracoes.md:69 para dizer que são manuais/sem cron.
- **Resolução (2026-12-02)**: tomado o segundo caminho da ficha, por ser o verdadeiro:
  `docs/agentes/integracoes.md` passou a dizer que `nexus-auto-healing`, `execute-protocol`,
  `ingest-biosync`, `webhook-status`, `health` e `health-check` **não têm cron nenhum** e são chamadas
  sob demanda (com o arquivo que dispara cada uma). Dar efeito real a `execute_nexus_protocol` (hoje a
  RPC só insere em `nexus_tactical_logs` e devolve `success: true`) e agendar auto-cura são decisão do
  dono: é automação que mexe em dado de produção sozinha.
- **No caminho**: `execute-protocol` passou a exigir papel **admin** (`requireRole`), porque a RPC é
  SECURITY DEFINER e não confere papel — ver `docs/pendencias/07-06-functions-sem-auth.md`.
