-- E365 (lacuna da fatura): o operador tambem registra, cancela e audita fatura.
-- A 20261230121500 deu ao operador coleta e entrega; a fatura da transportadora
-- ficou so com policy de admin, entao o operador que confere a fatura no dia a dia
-- nao conseguia gravar, cancelar nem ler quem mudou o que.
-- 1) "cancelada" passa a exigir motivo gravado (fatura cancelada sem porque nao se explica)
-- 2) operador (papel user) e admin gravam a fatura e os itens
-- 3) toda mudanca de status da fatura fica em audit_logs com autor, data e antes/depois
-- 4) ninguem apaga fatura nem item: cancelar muda a situacao, o registro continua

-- ---------------------------------------------------------------------------
-- 1) Cancelamento exige motivo
-- ---------------------------------------------------------------------------
ALTER TABLE public.faturas_transportadora
  ADD COLUMN IF NOT EXISTS motivo_cancelamento TEXT;

COMMENT ON COLUMN public.faturas_transportadora.motivo_cancelamento IS
  'E365: motivo informado por quem cancelou a fatura. Obrigatorio quando o status e cancelada.';

-- ---------------------------------------------------------------------------
-- 2) Policies: operador (papel user) e admin leem, inserem e atualizam
-- ---------------------------------------------------------------------------
-- DELETE nao ganha policy nenhuma: fatura nao se apaga, cancela.
DROP POLICY IF EXISTS "Operadores leem faturas_transportadora" ON public.faturas_transportadora;
CREATE POLICY "Operadores leem faturas_transportadora"
  ON public.faturas_transportadora FOR SELECT TO authenticated
  USING (public.pode_operar_logistica(auth.uid()));

DROP POLICY IF EXISTS "Operadores inserem faturas_transportadora" ON public.faturas_transportadora;
CREATE POLICY "Operadores inserem faturas_transportadora"
  ON public.faturas_transportadora FOR INSERT TO authenticated
  WITH CHECK (public.pode_operar_logistica(auth.uid()));

DROP POLICY IF EXISTS "Operadores atualizam faturas_transportadora" ON public.faturas_transportadora;
CREATE POLICY "Operadores atualizam faturas_transportadora"
  ON public.faturas_transportadora FOR UPDATE TO authenticated
  USING (public.pode_operar_logistica(auth.uid()))
  WITH CHECK (public.pode_operar_logistica(auth.uid()));

DROP POLICY IF EXISTS "Operadores leem itens_fatura" ON public.itens_fatura;
CREATE POLICY "Operadores leem itens_fatura"
  ON public.itens_fatura FOR SELECT TO authenticated
  USING (public.pode_operar_logistica(auth.uid()));

DROP POLICY IF EXISTS "Operadores inserem itens_fatura" ON public.itens_fatura;
CREATE POLICY "Operadores inserem itens_fatura"
  ON public.itens_fatura FOR INSERT TO authenticated
  WITH CHECK (public.pode_operar_logistica(auth.uid()));

DROP POLICY IF EXISTS "Operadores atualizam itens_fatura" ON public.itens_fatura;
CREATE POLICY "Operadores atualizam itens_fatura"
  ON public.itens_fatura FOR UPDATE TO authenticated
  USING (public.pode_operar_logistica(auth.uid()))
  WITH CHECK (public.pode_operar_logistica(auth.uid()));
-- Privilegio de tabela: a policy sozinha nao abre a escrita.
GRANT INSERT, UPDATE ON public.faturas_transportadora TO authenticated;
GRANT INSERT, UPDATE ON public.itens_fatura TO authenticated;

-- ---------------------------------------------------------------------------
-- 3) Historico: quem mudou o status ou o motivo da fatura, quando e de/para.
-- O antes/depois leva os dois campos: reabrir apaga a coluna, nao o registro.
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado: o historico tem de ser gravado por qualquer autor
-- da mudanca, mas audit_logs nao tem policy de INSERT que sirva aqui; o privilegio
-- vem do dono e o registro fica com o user_id de quem escreveu.
CREATE OR REPLACE FUNCTION public.registrar_mudanca_status_fatura()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp
AS $$
DECLARE
  _de     text;
  _para   text;
  _motivo_de   text;
  _motivo_para text;
  _acao   text;
BEGIN
  _de   := to_jsonb(OLD) ->> 'status';
  _para := to_jsonb(NEW) ->> 'status';
  _motivo_de   := OLD.motivo_cancelamento;
  _motivo_para := NEW.motivo_cancelamento;

  -- Nada mudou de fato: sem registro.
  IF _de IS NOT DISTINCT FROM _para
     AND _motivo_de IS NOT DISTINCT FROM _motivo_para THEN
    RETURN NEW;
  END IF;

  -- O motivo faz parte do antes/depois: reabrir a fatura apaga a coluna no
  -- registro, mas o texto continua aqui; trocar o motivo deixa o anterior.
  _acao := CASE
    WHEN _de IS DISTINCT FROM _para THEN 'status_alterado'
    ELSE 'motivo_alterado'
  END;

  INSERT INTO public.audit_logs (user_id, action, table_name, record_id, old_data, new_data)
  VALUES (
    auth.uid(),
    _acao,
    TG_TABLE_NAME,
    (to_jsonb(NEW) ->> 'id')::uuid,
    jsonb_build_object('status', _de, 'motivo_cancelamento', _motivo_de),
    jsonb_build_object('status', _para, 'motivo_cancelamento', _motivo_para)
  );

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.registrar_mudanca_status_fatura() IS
  'E365: grava em audit_logs quem mudou o status ou o motivo da fatura, com o antes e o depois (status e motivo_cancelamento). Roda com privilegio do dono para nao depender de policy de escrita em audit_logs.';

REVOKE ALL ON FUNCTION public.registrar_mudanca_status_fatura() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.registrar_mudanca_status_fatura() OWNER TO postgres;

DROP TRIGGER IF EXISTS tr_faturas_status_audit ON public.faturas_transportadora;
CREATE TRIGGER tr_faturas_status_audit
AFTER UPDATE OF status, motivo_cancelamento ON public.faturas_transportadora
FOR EACH ROW EXECUTE FUNCTION public.registrar_mudanca_status_fatura();

-- ---------------------------------------------------------------------------
-- 4) Cancelamento sem motivo e recusado; retirada do status devolve o motivo
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exigir_motivo_cancelamento_fatura()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp
AS $$
BEGIN
  IF NEW.status = 'cancelada' AND NEW.deleted_at IS NULL THEN
    IF nullif(btrim(coalesce(NEW.motivo_cancelamento, '')), '') IS NULL THEN
      RAISE EXCEPTION 'fatura cancelada sem motivo'
        USING ERRCODE = '22023',
              HINT = 'Informe motivo_cancelamento ao cancelar a fatura.';
    END IF;
  END IF;

  -- Fatura reaberta: o motivo antigo explicaria um cancelamento que nao vale mais.
  IF TG_OP = 'UPDATE'
     AND OLD.status = 'cancelada'
     AND NEW.status <> 'cancelada' THEN
    NEW.motivo_cancelamento := NULL;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.exigir_motivo_cancelamento_fatura() IS
  'E365: recusa fatura cancelada sem motivo e limpa o motivo quando a fatura deixa de estar cancelada.';

REVOKE ALL ON FUNCTION public.exigir_motivo_cancelamento_fatura() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.exigir_motivo_cancelamento_fatura() OWNER TO postgres;

DROP TRIGGER IF EXISTS tr_faturas_exige_motivo ON public.faturas_transportadora;
CREATE TRIGGER tr_faturas_exige_motivo
BEFORE INSERT OR UPDATE ON public.faturas_transportadora
FOR EACH ROW EXECUTE FUNCTION public.exigir_motivo_cancelamento_fatura();

-- ---------------------------------------------------------------------------
-- 5) Ninguem apaga fatura nem item, nem o admin
-- ---------------------------------------------------------------------------
REVOKE DELETE, TRUNCATE ON public.faturas_transportadora FROM authenticated, anon;
REVOKE DELETE, TRUNCATE ON public.itens_fatura FROM authenticated, anon;