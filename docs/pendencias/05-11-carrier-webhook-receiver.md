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
- **Status**: RESOLVIDO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Lido supabase/functions/carrier-webhook-receiver/index.ts na íntegra: mapCarrierStatus (linhas 15-50) mapeia para o enum entrega_status; HMAC em verifyWebhookHmac (linha ~91); idempotência via buildEventKey/claimIdempotencyKey (linhas ~126-162, PR #348 confirmado no git log); grava automation_audit_logs (linha ~167); bloco 174-232 busca a entrega por codigo_rastreamento/numero_entrega, faz update de status/data_entrega_efetiva/recebedor e insere em ocorrencias quando status='ocorrencia'; catch final grava webhook_inbound_failures (linhas ~242-262, PR #459 confirmado). git log 99ca866..HEAD confirma PR #280 (00ef638) 'feat: carrier-webhook atualiza entrega/ocorrencia e mapeia status (5.11)'. src/integrations/supabase/types.ts:1956 e linhas próximas confirmam o enum entrega_status existe e é usado em tabelas reais.
