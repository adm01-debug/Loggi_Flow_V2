-- Etapa 032 do PLANO_TRANSPORTADORAS_200_ETAPAS: registro de chamadas do gateway.
--
-- Antes disto, a resposta para "por que essa cotacao falhou ontem" vivia so nos
-- logs da edge, que a plataforma expira. O `carrier-gateway` passa a gravar uma
-- linha por chamada em `carrier_api_calls` (transportadora, operacao, status,
-- latencia, erro e usuario) e a retencao de 30 dias roda no cron diario.
--
-- A leitura e so de admin: a tabela guarda id de usuario e mensagem de erro da
-- transportadora, que nao sao dado de operacao. Escrita e service_role (o
-- gateway); sem policy de INSERT para `authenticated`.
--
-- Idempotente: CREATE TABLE IF NOT EXISTS, recriar funcao e reagendar o job.

CREATE TABLE IF NOT EXISTS public.carrier_api_calls (
  id bigserial PRIMARY KEY,
  carrier text NOT NULL,
  operation text NOT NULL,
  status_code integer NOT NULL,
  ok boolean NOT NULL,
  latency_ms integer NOT NULL CHECK (latency_ms >= 0),
  error_code text,
  error_message text,
  user_id uuid,
  request_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.carrier_api_calls IS
  'Uma linha por chamada do carrier-gateway (etapa 032). Retencao de 30 dias por cleanup_carrier_api_calls().';

CREATE INDEX IF NOT EXISTS idx_carrier_api_calls_carrier_created
  ON public.carrier_api_calls (carrier, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_carrier_api_calls_created
  ON public.carrier_api_calls (created_at DESC);

-- Indice parcial: a tela pede "ultimas falhas por transportadora", nao a tabela toda.
CREATE INDEX IF NOT EXISTS idx_carrier_api_calls_falhas
  ON public.carrier_api_calls (carrier, created_at DESC)
  WHERE ok = false;

ALTER TABLE public.carrier_api_calls ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.carrier_api_calls FROM anon, authenticated;
GRANT SELECT ON TABLE public.carrier_api_calls TO authenticated;

DROP POLICY IF EXISTS "carrier_api_calls: admin le" ON public.carrier_api_calls;
CREATE POLICY "carrier_api_calls: admin le"
  ON public.carrier_api_calls
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

REVOKE ALL ON SEQUENCE public.carrier_api_calls_id_seq FROM anon, authenticated;

-- SECURITY DEFINER justificado: a limpeza apaga linhas de todas as empresas e
-- roda por cron sem sessao de usuario; RLS de carrier_api_calls nao daria o
-- DELETE necessario, entao a funcao roda como owner com search_path fixo.
CREATE OR REPLACE FUNCTION public.cleanup_carrier_api_calls(days_to_keep integer DEFAULT 30)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.carrier_api_calls
   WHERE created_at < now() - make_interval(days => days_to_keep);
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$function$;

REVOKE ALL ON FUNCTION public.cleanup_carrier_api_calls(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_carrier_api_calls(integer) TO service_role;

DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-carrier-api-calls-daily') THEN
    PERFORM cron.unschedule('cleanup-carrier-api-calls-daily');
  END IF;
END
$do$;

SELECT cron.schedule(
  'cleanup-carrier-api-calls-daily',
  '55 3 * * *',
  'SELECT public.cleanup_carrier_api_calls(30);'
);