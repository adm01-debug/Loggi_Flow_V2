-- Rollback da migration 20261202190000_codigo_externo_freight_gateway.sql
-- Remove a unicidade do codigo do gateway em freight_integration_mappings.
-- Atencao: depois deste rollback dois gateways de webhook voltam a poder reivindicar o mesmo
-- codigo, e a decisao do interruptor fica ambigua (uma linha ligada libera o evento). A guarda
-- passa a existir so na UI (src/pages/ConfiguracoesFrete.tsx, addMapping).
DROP INDEX IF EXISTS public.freight_integration_mappings_codigo_externo_key;
