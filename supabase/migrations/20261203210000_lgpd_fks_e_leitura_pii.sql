-- =============================================================================
-- LGPD: apagamento deixa de travar e leitura de dado pessoal passa a ser
-- registrada (ficha docs/pendencias/01-20, itens 2 e 3)
-- =============================================================================

-- ITEM 3 — FKs para auth.users sem ação (NO ACTION) travavam o apagamento.
-- -----------------------------------------------------------------------------
-- Medido em produção (2026-12-03): 16 tabelas de `public` têm FK para
-- `auth.users` com `confdeltype = 'a'` (NO ACTION). Se o titular tivesse linha em
-- qualquer uma delas, `auth.admin.deleteUser` falhava DEPOIS de `profiles` já ter
-- sido apagado — login vivo, perfil sumido, apagamento pela metade.
-- Linhas por tabela medidas: telemetry_logs 1805, business_rules_config 25,
-- conciliacoes 8, business_rules 7, error_events 1, logistica_reversa 1,
-- geo_access_rules 1, geo_blocking_rules 1; as demais 0.
--
-- Ação por coluna, pela natureza do vínculo com o titular:
--   * coluna de AUTORIA (`created_by`, `updated_by`, `action_by`, `proposed_by`,
--     `applied_by`, `conciliado_por`) → SET NULL: é registro operacional do
--     sistema; apagar o operador não pode apagar histórico de negócio.
--   * `user_id` de LOG TÉCNICO (`telemetry_logs`, `error_events`) → SET NULL:
--     mesma regra que `security_events`/`rate_limit_logs` já usam.
--   * `user_id` com dado do titular (`delivery_receipt_audit`,
--     `freight_decisions`, `scheduled_reports`) → CASCADE: é dado do titular,
--     sai junto com ele (é o que o direito ao esquecimento pede).

DO $$
DECLARE
  alvo record;
  acao text;
BEGIN
  FOR alvo IN
    SELECT c.conrelid::regclass AS tabela, c.conname, a.attname AS coluna
    FROM pg_constraint c
    JOIN unnest(c.conkey) k(attnum) ON true
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
    WHERE c.contype = 'f'
      AND c.confrelid = 'auth.users'::regclass
      AND c.confdeltype = 'a'
      AND c.connamespace = 'public'::regnamespace
  LOOP
    acao := CASE
      WHEN alvo.coluna IN ('created_by', 'updated_by', 'action_by', 'proposed_by', 'applied_by', 'conciliado_por') THEN 'SET NULL'
      WHEN alvo.tabela::text IN ('telemetry_logs', 'error_events') THEN 'SET NULL'
      WHEN alvo.coluna = 'user_id' THEN 'CASCADE'
    END;

    IF acao IS NULL THEN
      RAISE EXCEPTION 'FK sem regra definida: %.% (%)', alvo.tabela, alvo.coluna, alvo.conname;
    END IF;

    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', alvo.tabela, alvo.conname);
    EXECUTE format(
      'ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE %s',
      alvo.tabela, alvo.conname, alvo.coluna, acao
    );
  END LOOP;
END $$;

-- ITEM 2 — registro de leitura de dado pessoal (PII) com correlação.
-- -----------------------------------------------------------------------------
-- `audit_logs` já registra INSERT/UPDATE/DELETE por trigger, mas nenhuma LEITURA.
-- A LGPD (art. 46) e o que o docs/LGPD_COMPLIANCE.md prometia exigem rastro de
-- quem consultou dado pessoal. Em vez de abrir INSERT de `audit_logs` para o
-- navegador (a policy "Strict insert audit logs" é `WITH CHECK (true)` — qualquer
-- usuário forjaría log de outro), a gravação fica nesta função SECURITY DEFINER:
-- o `user_id` é sempre `auth.uid()` e o `correlation_id` é guardado em `new_data`.
--
-- SECURITY DEFINER justificado: precisa escrever em `audit_logs`, que a RLS só
-- libera para admin; a função confere que há sessão e grava o autor pelo token,
-- nunca por parâmetro, então não permite forjar registro de terceiro.
CREATE OR REPLACE FUNCTION public.fn_registrar_leitura_pii(
  p_tabela text,
  p_record_id text,
  p_correlation_id text DEFAULT NULL,
  p_campos text[] DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_email text;
  v_nome text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'requer sessão autenticada' USING ERRCODE = '42501';
  END IF;
  IF coalesce(btrim(p_tabela), '') = '' OR coalesce(btrim(p_record_id), '') = '' THEN
    RAISE EXCEPTION 'tabela e record_id são obrigatórios' USING ERRCODE = '22023';
  END IF;

  SELECT p.email, p.full_name INTO v_email, v_nome
  FROM public.profiles p WHERE p.id = auth.uid();

  INSERT INTO public.audit_logs (
    table_name, record_id, action, user_id, user_email, user_name, new_data
  ) VALUES (
    p_tabela, p_record_id, 'READ_PII', auth.uid(), v_email, v_nome,
    jsonb_strip_nulls(jsonb_build_object(
      'correlation_id', p_correlation_id,
      'campos', p_campos
    ))
  ) RETURNING id INTO v_id;

  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION public.fn_registrar_leitura_pii(text, text, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_registrar_leitura_pii(text, text, text, text[]) TO authenticated;

COMMENT ON FUNCTION public.fn_registrar_leitura_pii(text, text, text, text[]) IS
  'Registra em audit_logs (action=READ_PII) que o usuário da sessão leu dado pessoal de um registro, com correlation_id. Autor vem de auth.uid(). Ficha docs/pendencias/01-20.';

COMMENT ON COLUMN public.audit_logs.new_data IS
  'Para action=READ_PII: {"correlation_id": <id da requisição>, "campos": [...]}. Para INSERT/UPDATE/DELETE: o registro novo.';