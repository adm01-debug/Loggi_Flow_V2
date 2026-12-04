-- Rollback de 20261203210000_lgpd_fks_e_leitura_pii.sql (ficha 01-20).
-- 1. Remove a RPC de registro de leitura de PII.
-- 2. Devolve as 16 FKs para auth.users ao estado anterior: NO ACTION
--    (`ON DELETE NO ACTION`). ATENÇÃO: com isto o apagamento do titular volta a
--    falhar se ele tiver linha em telemetry_logs, business_rules_config,
--    conciliacoes, business_rules, error_events, logistica_reversa,
--    geo_access_rules ou geo_blocking_rules — e `profiles` já terá sido apagado.
-- Nenhum dado é apagado por este rollback; os logs READ_PII já gravados ficam.
DROP FUNCTION IF EXISTS public.fn_registrar_leitura_pii(text, text, text, text[]);

DO $$
DECLARE
  alvo record;
BEGIN
  FOR alvo IN
    SELECT c.conrelid::regclass AS tabela, c.conname, a.attname AS coluna
    FROM pg_constraint c
    JOIN unnest(c.conkey) k(attnum) ON true
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
    WHERE c.contype = 'f'
      AND c.confrelid = 'auth.users'::regclass
      AND c.confdeltype IN ('n', 'c')
      AND c.connamespace = 'public'::regnamespace
      AND (
        a.attname IN ('created_by', 'updated_by', 'action_by', 'proposed_by', 'applied_by', 'conciliado_por')
        OR c.conrelid::regclass::text IN ('telemetry_logs', 'error_events')
        OR (a.attname = 'user_id' AND c.conrelid::regclass::text IN ('delivery_receipt_audit', 'freight_decisions', 'scheduled_reports'))
      )
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', alvo.tabela, alvo.conname);
    EXECUTE format(
      'ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id)',
      alvo.tabela, alvo.conname, alvo.coluna
    );
  END LOOP;
END $$;

COMMENT ON COLUMN public.audit_logs.new_data IS NULL;