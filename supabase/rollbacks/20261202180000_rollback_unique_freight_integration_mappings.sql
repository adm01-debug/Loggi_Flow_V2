-- Rollback da migration 20261202180000_unique_freight_integration_mappings.sql
-- Remove o UNIQUE por (transportadora_id, source_type) de freight_integration_mappings.
-- Atencao: depois deste rollback a tela volta a poder criar dois gateways de webhook para a
-- mesma transportadora, e a guarda passa a existir so na UI (src/pages/ConfiguracoesFrete.tsx).
DROP INDEX IF EXISTS public.freight_integration_mappings_transportadora_source_key;
