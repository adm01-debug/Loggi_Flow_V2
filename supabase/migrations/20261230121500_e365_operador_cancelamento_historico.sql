-- E365: Dar ao operador o que ele opera, com cancelamento e historico de quem mudou
-- 1) status "cancelada" para coleta e entrega
-- 2) operador muda status operacional; admin mantem tudo (fretes, ocorrencias, cadastros)
-- 3) todo cambio de status em coletas/entregas fica registrado em audit_logs com autor e de/para

ALTER TYPE public.coleta_status ADD VALUE IF NOT EXISTS 'cancelada';
ALTER TYPE public.entrega_status ADD VALUE IF NOT EXISTS 'cancelada';

-- Por que a coleta foi cancelada: cancelamento sem motivo nao se explica depois.
ALTER TABLE public.coletas ADD COLUMN IF NOT EXISTS motivo_cancelamento TEXT;

COMMENT ON COLUMN public.coletas.motivo_cancelamento IS
  'E365: motivo informado por quem cancelou a coleta.';

-- ---------------------------------------------------------------------------
-- Funcoes de permissao
-- ---------------------------------------------------------------------------
-- Operador = quem tem papel 'user' (o papel que a base ja da a todo colaborador
-- convidado). Admin continua com poder total.
CREATE OR REPLACE FUNCTION public.pode_operar_logistica(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public, pg_catalog, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
     WHERE user_id = _user_id
       AND role IN ('admin'::public.app_role, 'user'::public.app_role)
  );
$$;

COMMENT ON FUNCTION public.pode_operar_logistica(uuid) IS
  'E365: verdadeiro para admin e operador (papel user), que podem mudar status operacional.';

GRANT EXECUTE ON FUNCTION public.pode_operar_logistica(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Policies de escrita: troca o "qualquer um" pelo papel certo
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can insert entregas" ON public.entregas;
DROP POLICY IF EXISTS "Authenticated users can update entregas" ON public.entregas;
DROP POLICY IF EXISTS "Authenticated users can delete entregas" ON public.entregas;

DROP POLICY IF EXISTS "Operadores criam entregas" ON public.entregas;
CREATE POLICY "Operadores criam entregas"
  ON public.entregas FOR INSERT TO authenticated
  WITH CHECK (public.pode_operar_logistica(auth.uid()));

DROP POLICY IF EXISTS "Operadores atualizam entregas" ON public.entregas;
CREATE POLICY "Operadores atualizam entregas"
  ON public.entregas FOR UPDATE TO authenticated
  USING (public.pode_operar_logistica(auth.uid()))
  WITH CHECK (public.pode_operar_logistica(auth.uid()));

DROP POLICY IF EXISTS "Somente admin exclui entregas" ON public.entregas;
CREATE POLICY "Somente admin exclui entregas"
  ON public.entregas FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Authenticated users can insert coletas" ON public.coletas;
DROP POLICY IF EXISTS "Authenticated users can update coletas" ON public.coletas;
DROP POLICY IF EXISTS "Authenticated users can delete coletas" ON public.coletas;

DROP POLICY IF EXISTS "Operadores criam coletas" ON public.coletas;
CREATE POLICY "Operadores criam coletas"
  ON public.coletas FOR INSERT TO authenticated
  WITH CHECK (public.pode_operar_logistica(auth.uid()));

DROP POLICY IF EXISTS "Operadores atualizam coletas" ON public.coletas;
CREATE POLICY "Operadores atualizam coletas"
  ON public.coletas FOR UPDATE TO authenticated
  USING (public.pode_operar_logistica(auth.uid()))
  WITH CHECK (public.pode_operar_logistica(auth.uid()));

DROP POLICY IF EXISTS "Somente admin exclui coletas" ON public.coletas;
CREATE POLICY "Somente admin exclui coletas"
  ON public.coletas FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Fretes (internos) e ocorrencias: escrita so de admin.
DO $$
BEGIN
  IF to_regclass('public.fretes_internos') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated users can insert fretes_internos" ON public.fretes_internos';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated users can update fretes_internos" ON public.fretes_internos';
    EXECUTE 'CREATE POLICY "Somente admin cria fretes internos" ON public.fretes_internos FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), ''admin''::public.app_role))';
    EXECUTE 'CREATE POLICY "Somente admin atualiza fretes internos" ON public.fretes_internos FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), ''admin''::public.app_role)) WITH CHECK (public.has_role(auth.uid(), ''admin''::public.app_role))';
  END IF;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.ocorrencias') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated users can insert ocorrencias" ON public.ocorrencias';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated users can update ocorrencias" ON public.ocorrencias';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated users can delete ocorrencias" ON public.ocorrencias';
    EXECUTE 'CREATE POLICY "Somente admin cria ocorrencias" ON public.ocorrencias FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), ''admin''::public.app_role))';
    EXECUTE 'CREATE POLICY "Somente admin atualiza ocorrencias" ON public.ocorrencias FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), ''admin''::public.app_role)) WITH CHECK (public.has_role(auth.uid(), ''admin''::public.app_role))';
    EXECUTE 'CREATE POLICY "Somente admin exclui ocorrencias" ON public.ocorrencias FOR DELETE TO authenticated USING (public.has_role(auth.uid(), ''admin''::public.app_role))';
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- Historico de quem mudou o status
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado: o historico tem de ser gravado por qualquer autor
-- da mudanca de status, mas audit_logs nao tem policy de INSERT para authenticated;
-- o privilegio vem do dono e o registro fica com o user_id de quem escreveu.
CREATE OR REPLACE FUNCTION public.registrar_mudanca_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp
AS $$
DECLARE
  _de   text;
  _para text;
BEGIN
  _de   := to_jsonb(OLD) ->> 'status';
  _para := to_jsonb(NEW) ->> 'status';

  IF _de IS NOT DISTINCT FROM _para THEN
    RETURN NEW;
  END IF;

  -- audit_logs nao tem entity_type/entity_id: as colunas reais sao table_name e
  -- record_id (uuid). A versao anterior estourava 42703 ao rodar.
  INSERT INTO public.audit_logs (user_id, action, table_name, record_id, old_data, new_data)
  VALUES (
    auth.uid(),
    'status_alterado',
    TG_TABLE_NAME,
    (to_jsonb(NEW) ->> 'id')::uuid,
    jsonb_build_object('status', _de),
    jsonb_build_object('status', _para)
  );

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.registrar_mudanca_status() IS
  'E365: grava em audit_logs quem mudou o status, de qual para qual. Roda com privilegio do dono para nao depender de policy de escrita em audit_logs.';

-- Funcao de gatilho: quem executa e o dono da tabela, nunca anon.
REVOKE ALL ON FUNCTION public.registrar_mudanca_status() FROM PUBLIC;
ALTER FUNCTION public.registrar_mudanca_status() OWNER TO postgres;

DROP TRIGGER IF EXISTS tr_entregas_status_audit ON public.entregas;
CREATE TRIGGER tr_entregas_status_audit
AFTER UPDATE OF status ON public.entregas
FOR EACH ROW EXECUTE FUNCTION public.registrar_mudanca_status();

DROP TRIGGER IF EXISTS tr_coletas_status_audit ON public.coletas;
CREATE TRIGGER tr_coletas_status_audit
AFTER UPDATE OF status ON public.coletas
FOR EACH ROW EXECUTE FUNCTION public.registrar_mudanca_status();

-- E365: cancelamento de entrega com motivo
ALTER TABLE public.entregas ADD COLUMN IF NOT EXISTS motivo_cancelamento TEXT;

COMMENT ON COLUMN public.entregas.motivo_cancelamento IS
  'E365: motivo informado por quem cancelou a entrega.';