# 10.3 — error_events

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**: playbook manda investigar nela.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO no documento (2026-12-02); gravar em error_events exige migration (dono)
- **Evidência (2026-11-29)**: Confirmado em main@2850362: src/components/common/WidgetErrorBoundary.tsx:40 e src/hooks/analytics/useTelemetry.ts:43-44 gravam em error_events (fallback de telemetry_logs); `grep -rn error_events supabase/functions/` = 0 ocorrências; nenhuma função do snapshot origin/contexto docs/contexto/supabase/functions/ escreve nela. docs/INCIDENT_PLAYBOOK.md:16 ainda manda inspecionar error_events para falha de integração (linha 7 manda checar Cloudflare, que também não é a infra real). git log 99ca866..HEAD -- docs/INCIDENT_PLAYBOOK.md = vazio (nenhum commit tocou o arquivo). docs/pendencias/_ordem.md:57 só lista o item como pendente, sem indicação de resolução.
- **Falta (2026-11-29)**: Edge functions de integração passarem a gravar falhas em error_events (ajuste de coluna/migration, já que user_id é NOT NULL/FK) ou corrigir INCIDENT_PLAYBOOK.md:16 para apontar logs das edge functions/Sentry.
- **Resolução (2026-12-02)**: `docs/INCIDENT_PLAYBOOK.md:16` mandava "inspecionar `error_events` no
  banco" para diagnosticar falha de integração — e **nada grava ali**. A linha passou a apontar onde o
  dado existe de verdade: logs da edge function no painel do Supabase, `public.nexus_tactical_logs`
  (que o monitor de regressão alimenta) e o Sentry para erro de front. Registrado também **por que**
  não se grava: `error_events.user_id` é `NOT NULL` com FK, e falha de integração disparada por cron
  não tem usuário — gravar exigiria migration (coluna nullable ou usuário de sistema), que é DDL em
  produção e decisão do dono.
