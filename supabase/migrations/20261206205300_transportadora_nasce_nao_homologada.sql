-- RB-092 (lote Loggi onda 4): transportadora nao nasce homologada.
--
-- Causa: `transportadoras.homologada BOOLEAN DEFAULT TRUE` e `data_homologacao DEFAULT now()`
-- (20251215123841_69fdc13e-5215-49b0-abfb-1c49d264c2a0.sql:20-21). Toda transportadora
-- cadastrada entrava homologada, sem checklist nem responsavel, e ja aparecia na cotacao e na
-- coleta. Qualquer usuario ligava a chave "Homologada" no formulario.
--
-- Decisao (DD-03/DD-36): o cadastro e a homologacao da transportadora sao do Singu V2
-- (`carrier_homologations`: status, checklist em `criterios_checados`, avaliador da Logistica,
-- validade; `fn_homologar_carrier`). O Loggi NAO duplica o checklist: guarda so uma copia de
-- leitura (origem, id da homologacao no Singu, validade), que a rotina de sincronizacao
-- Singu -> Loggi grava com papel de sistema.
--
-- Regras desta migration:
--   1. Nova transportadora nasce `homologada = false` ("a validar"), sem data de homologacao.
--   2. As ja cadastradas e homologadas NAO sao rebaixadas: ficam "homologada (legado)", com a
--      data que ja tinham (ou a do cadastro). Rebaixar depende de decisao do dono.
--   3. Usuario do app (anon/authenticated) nao liga a homologacao nem mexe na copia de leitura;
--      desligar (suspender) continua permitido, porque so restringe.
--   4. Ligar a homologacao exige origem 'singu' e o id da homologacao no Singu.
--   5. Transportadora nao homologada nao recebe coleta nem pedido de cotacao multicanal.

-- 1. Copia de leitura da homologacao (dona: Singu)
ALTER TABLE public.transportadoras
  ADD COLUMN IF NOT EXISTS homologacao_origem text,
  ADD COLUMN IF NOT EXISTS homologacao_singu_id uuid,
  ADD COLUMN IF NOT EXISTS homologacao_validade date;

ALTER TABLE public.transportadoras
  ADD CONSTRAINT transportadoras_homologacao_origem_chk
  CHECK (homologacao_origem IS NULL OR homologacao_origem IN ('legado', 'singu'));

COMMENT ON COLUMN public.transportadoras.homologada IS
  'Copia de leitura. Dono: Singu V2 (carrier_homologations). Nasce false; so a rotina de sistema liga, com origem singu.';
COMMENT ON COLUMN public.transportadoras.homologacao_origem IS
  'legado = homologada antes do RB-092 (migrada em 06/12/2026, sem checklist); singu = homologacao com checklist e avaliador no Singu.';
COMMENT ON COLUMN public.transportadoras.homologacao_singu_id IS
  'id de carrier_homologations no Singu V2 (sem FK: outro banco).';
COMMENT ON COLUMN public.transportadoras.homologacao_validade IS
  'Validade da homologacao no Singu (carrier_homologations.validade).';

-- 2. Legado: as homologadas de hoje continuam homologadas, marcadas como legado, com data
UPDATE public.transportadoras
   SET homologacao_origem = 'legado',
       data_homologacao = COALESCE(data_homologacao, created_at)
 WHERE homologada IS TRUE
   AND homologacao_origem IS NULL;

-- NULL nunca contou como homologada (a cotacao filtra `homologada = true`): vira false
UPDATE public.transportadoras SET homologada = false WHERE homologada IS NULL;

ALTER TABLE public.transportadoras
  ALTER COLUMN homologada SET DEFAULT false,
  ALTER COLUMN homologada SET NOT NULL,
  ALTER COLUMN data_homologacao DROP DEFAULT;

ALTER TABLE public.transportadoras
  ADD CONSTRAINT transportadoras_homologada_tem_origem_chk
  CHECK (homologada IS NOT TRUE OR homologacao_origem IS NOT NULL);

-- 3 e 4. Guarda da homologacao. SECURITY INVOKER de proposito: decide pelo papel de quem chama
-- (PostgREST faz SET ROLE anon/authenticated/service_role).
CREATE OR REPLACE FUNCTION public.fn_guarda_homologacao_transportadora()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_usuario_app boolean := current_user IN ('anon', 'authenticated');
BEGIN
  -- Ligar a homologacao: so a rotina de sistema, sempre com referencia ao Singu.
  IF NEW.homologada IS TRUE AND (TG_OP = 'INSERT' OR OLD.homologada IS NOT TRUE) THEN
    IF v_usuario_app THEN
      RAISE EXCEPTION 'Transportadora so e homologada no Singu (checklist e avaliador da Logistica). Ela entra no Loggi como "a validar".'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.homologacao_origem IS DISTINCT FROM 'singu' OR NEW.homologacao_singu_id IS NULL THEN
      RAISE EXCEPTION 'Homologacao sem referencia ao Singu (homologacao_origem = singu e homologacao_singu_id)'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  -- Usuario do app nao escreve a copia de leitura.
  IF v_usuario_app THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.homologacao_origem IS NOT NULL OR NEW.homologacao_singu_id IS NOT NULL
         OR NEW.homologacao_validade IS NOT NULL OR NEW.data_homologacao IS NOT NULL THEN
        RAISE EXCEPTION 'Dados de homologacao vem do Singu e nao sao digitados no Loggi'
          USING ERRCODE = '42501';
      END IF;
    ELSIF NEW.homologacao_origem IS DISTINCT FROM OLD.homologacao_origem
       OR NEW.homologacao_singu_id IS DISTINCT FROM OLD.homologacao_singu_id
       OR NEW.homologacao_validade IS DISTINCT FROM OLD.homologacao_validade
       OR NEW.data_homologacao IS DISTINCT FROM OLD.data_homologacao THEN
      RAISE EXCEPTION 'Dados de homologacao vem do Singu e nao sao digitados no Loggi'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_guarda_homologacao_transportadora() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS a_guarda_homologacao_transportadora ON public.transportadoras;
CREATE TRIGGER a_guarda_homologacao_transportadora
  BEFORE INSERT OR UPDATE ON public.transportadoras
  FOR EACH ROW EXECUTE FUNCTION public.fn_guarda_homologacao_transportadora();

-- 5. Coleta e pedido de cotacao so com transportadora homologada.
-- SECURITY DEFINER justificado: a trava le `transportadoras.homologada` e nao pode depender da RLS
-- de quem grava a coleta/cotacao (uma policy mais restrita faria a trava recusar transportadora
-- homologada). Nao expoe dado (so bloqueia), nao e chamavel por RPC (RETURNS trigger) e tem
-- `SET search_path = public`.
CREATE OR REPLACE FUNCTION public.fn_exige_transportadora_homologada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.transportadora_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.transportadora_id IS DISTINCT FROM OLD.transportadora_id) THEN
    IF NOT EXISTS (
      SELECT 1
        FROM public.transportadoras t
       WHERE t.id = NEW.transportadora_id
         AND t.homologada
         AND t.deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Transportadora nao homologada (ou excluida): homologue no Singu antes de usar em %', TG_TABLE_NAME
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_exige_transportadora_homologada() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS a_exige_transportadora_homologada ON public.coletas;
CREATE TRIGGER a_exige_transportadora_homologada
  BEFORE INSERT OR UPDATE OF transportadora_id ON public.coletas
  FOR EACH ROW EXECUTE FUNCTION public.fn_exige_transportadora_homologada();

DROP TRIGGER IF EXISTS a_exige_transportadora_homologada ON public.cotacoes_multicanal;
CREATE TRIGGER a_exige_transportadora_homologada
  BEFORE INSERT ON public.cotacoes_multicanal
  FOR EACH ROW EXECUTE FUNCTION public.fn_exige_transportadora_homologada();
