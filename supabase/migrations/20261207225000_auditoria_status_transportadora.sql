-- =============================================================================
-- Etapa 024 — Auditoria de alteracao manual de status
-- =============================================================================
-- Medido em 2026-12-07: `audit_logs` tem 13 colunas e nenhum trigger nas
-- tabelas de logistica. Uma entrega marcada como "entregue" na mao, uma coleta
-- cancelada ou um codigo de rastreio reclassificado nao deixam registro: nao ha
-- como saber quem mudou, de que estado para qual e quando.
--
-- Regras fechadas de proposito:
--   * registra status de `entregas` e `coletas` e `conhecido` de
--     `codigos_rastreio`;
--   * `alterado_por` vem de `auth.uid()`; servico (service_role) grava nulo e
--     `origem = servico`;
--   * trigger e AFTER UPDATE, SECURITY DEFINER porque `audit_logs` tem RLS.
-- =============================================================================

-- SECURITY DEFINER justificado: o trigger precisa escrever em `audit_logs`,
-- que tem RLS e nenhuma policy de INSERT para o usuario logado. A funcao nao
-- recebe entrada externa (so OLD/NEW do trigger) e fixa o search_path, entao
-- nao ha superficie de escalonamento.
CREATE OR REPLACE FUNCTION public.registrar_alteracao_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_antes jsonb;
  v_depois jsonb;
BEGIN
  IF TG_TABLE_NAME = 'codigos_rastreio' THEN
    IF NEW.conhecido IS NOT DISTINCT FROM OLD.conhecido THEN
      RETURN NEW;
    END IF;
    v_antes := jsonb_build_object('conhecido', OLD.conhecido);
    v_depois := jsonb_build_object('conhecido', NEW.conhecido);
  ELSE
    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
      RETURN NEW;
    END IF;
    v_antes := jsonb_build_object('status', OLD.status);
    v_depois := jsonb_build_object('status', NEW.status);
  END IF;

  -- Colunas reais de `audit_logs` (manifesto 2026-12-09): `table_name`,
  -- `record_id`, `old_data`, `new_data`, `changed_fields`. `action` tem CHECK
  -- para INSERT/UPDATE/DELETE, entao o marco vem em `changed_fields` e
  -- `new_data.origem`, nao em `action`.
  INSERT INTO public.audit_logs (user_id, action, table_name, record_id, old_data, new_data, changed_fields, created_at)
  VALUES (
    v_uid,
    'UPDATE',
    TG_TABLE_NAME,
    NEW.id::text,
    v_antes,
    v_depois || jsonb_build_object('origem', CASE WHEN v_uid IS NULL THEN 'servico' ELSE 'usuario' END),
    CASE WHEN TG_TABLE_NAME = 'codigos_rastreio' THEN ARRAY['conhecido'] ELSE ARRAY['status'] END,
    now()
  );
  RETURN NEW;
END;
$fn$;

COMMENT ON FUNCTION public.registrar_alteracao_status() IS
  'Trilha em audit_logs toda mudanca manual de status (entregas, coletas) e de conhecimento de codigo. Etapa 024.';

DROP TRIGGER IF EXISTS entregas_audita_status ON public.entregas;
CREATE TRIGGER entregas_audita_status
  AFTER UPDATE OF status ON public.entregas
  FOR EACH ROW EXECUTE FUNCTION public.registrar_alteracao_status();

DROP TRIGGER IF EXISTS coletas_audita_status ON public.coletas;
CREATE TRIGGER coletas_audita_status
  AFTER UPDATE OF status ON public.coletas
  FOR EACH ROW EXECUTE FUNCTION public.registrar_alteracao_status();

DROP TRIGGER IF EXISTS codigos_rastreio_audita ON public.codigos_rastreio;
CREATE TRIGGER codigos_rastreio_audita
  AFTER UPDATE OF conhecido ON public.codigos_rastreio
  FOR EACH ROW EXECUTE FUNCTION public.registrar_alteracao_status();

-- Sem indice novo: `audit_logs` e particionada e ja tem
-- idx_audit_logs_record_composite (record_id, table_name, created_at DESC) e
-- as particoes com (record_id, table_name, created_at).
