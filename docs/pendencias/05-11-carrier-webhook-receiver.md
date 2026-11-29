# 5.11 — Carrier webhook genérico parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: RESOLVIDO — PR #280 (`00ef638`) "carrier-webhook atualiza entrega/ocorrência e mapeia
  status (5.11)". Hoje `supabase/functions/carrier-webhook-receiver/index.ts:15-50` (`mapCarrierStatus` →
  enum `entrega_status`), `:174-232` busca a entrega por `codigo_rastreamento`/`numero_entrega`, faz
  `update` de status/`data_entrega_efetiva`/`recebedor` e insere em `ocorrencias` quando o status é
  "ocorrencia"; continua gravando `automation_audit_logs`, com HMAC (`:91-96`), idempotência (PR #348) e
  falha persistida em `webhook_inbound_failures` (PR #459, `:242-262`). Colunas e enum usados existem no
  banco gerado: `src/integrations/supabase/types.ts:6290` (`entrega_status`),
  `entregas.codigo_rastreamento`/`numero_entrega`/`data_entrega_efetiva`/`recebedor`,
  `ocorrencias.entrega_id`/`tipo_ocorrencia`/`descricao`, `webhook_inbound_failures`. Secret
  `CARRIER_WEBHOOK_SECRET` catalogado (`set_missing_secrets.sh:38`); se está definido em produção: NÃO
  VERIFICADO.
- **Status**: 2026-11-29 (reauditoria independente, confere com a classificação anterior) — RESOLVIDO: PR
  #280 fez o webhook atualizar `entregas` e criar `ocorrencias`
  (`carrier-webhook-receiver/index.ts:174-232`), além do audit log; colunas/enum conferidos em
  `types.ts:6290`.
