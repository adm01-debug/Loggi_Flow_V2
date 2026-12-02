# 6.2 — Webhooks de saída para ERP/CRM

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: INVENTARIO:53, tela /webhooks.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — mutation quebrada removida (2026-12-02); trigger de saída segue com o dono
- **Evidência (2026-11-29)**: Lido supabase/functions/webhook-status/index.ts integralmente: usa safeFetch (:106), exige x-internal-secret ou role admin (:31-39), e list_webhooks filtra por created_by quando há callerSub (:187-189) — correções confirmadas. `grep -rn notify_status_change` no repo inteiro só acha a definição em index.ts/parse.ts e os testes de contrato (tests/contracts/webhook-status-input.spec.ts) — nada chama essa action. O snapshot do banco (origin/contexto docs/contexto/supabase/cron.md) não tem job nenhum citando webhook-status/notify_status_change (só purge-webhook-inbound-failures-daily, não relacionado). src/hooks/integrations/useClientWebhooks.tsx:132-141 (checkWebhookStatus) chama `supabase.functions.invoke('webhook-status', { body: { webhookId } })` — sem campo `action`, confirmando que cai fora dos cases implementados. `freight_webhooks` só aparece em supabase/migrations/ e no types.ts gerado — zero referência em src/ ou supabase/functions. git log confirma PR #274 (1a4c05a, safeFetch) e #297 (2aaab20, onda 1 segurança).
- **Falta (2026-11-29)**: 1) Disparar notify_status_change quando o status da entrega mudar (trigger com pg_net + x-internal-secret, ou chamada no fluxo de atualização) — migration/decisão do dono. 2) Corrigir checkWebhookStatus em useClientWebhooks.tsx:134 para mandar uma action válida, ou remover a função. 3) Decidir o destino de freight_webhooks (usar ou dropar). 4) Cobrir eventos de coleta (hoje só entrega.status_changed).

## Execução (2026-12-02) — item 2 RESOLVIDO

`checkWebhookStatus` removida de `src/hooks/integrations/useClientWebhooks.tsx`.
Mandava `{ webhookId }` **sem `action`**, e `webhook-status/index.ts:47` só
aceita `notify_status_change` e `list_webhooks` — a chamada era recusada na
validação sempre. Nenhuma tela a chamava (`grep` em `src/`), então não há perda
de funcionalidade; o que havia era uma função que só podia falhar.

**Falta (do dono)**: itens 1, 3 e 4 — disparar `notify_status_change` na mudança
de status (trigger com pg_net = DDL), decidir o destino de `freight_webhooks` e
cobrir eventos de coleta.
