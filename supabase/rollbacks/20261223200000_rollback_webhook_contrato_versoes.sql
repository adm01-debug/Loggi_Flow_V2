-- Rollback de 20261223200000_webhook_contrato_versoes.sql (etapas 120 e 123).
-- Antes de rodar: `_shared/contracts/registrarRecusa.ts` e
-- `src/hooks/integrations/useVersoesDeContrato.ts` escrevem/leem as duas
-- estruturas abaixo. Sem elas o webhook continua aceitando o evento (a recusa e
-- best-effort), mas o painel /webhooks fica sem versao e sem recusas por campo.
-- Os dados gravados sao apagados junto (sao log de recebimento, sem valor sem a
-- coluna que os agrupa); quem precisar do historico deve exportar antes.
BEGIN;

drop table if exists public.webhook_contract_violations;

drop index if exists public.idx_freight_webhooks_versao;
alter table public.freight_webhooks drop column if exists contract_version;

COMMIT;
