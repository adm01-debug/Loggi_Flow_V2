CREATE OR REPLACE FUNCTION public.fn_porteiro_segundo_fator()
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_claims jsonb := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb;
BEGIN
  -- Roda em TODA requisicao da API. Os IFs sao separados de proposito: `anon` nao tem
  -- EXECUTE em exigir_aal2(), e o Postgres confere o privilegio ao montar a expressao.
  IF COALESCE(v_claims ->> 'role', '') <> 'authenticated' THEN
    RETURN;
  END IF;
  IF v_claims ->> 'aal' = 'aal2' THEN
    RETURN;
  END IF;
  -- Liberadas em aal1: o que o anon ja pode chamar e a propria pergunta "cumpro o 2FA?"
  -- (usada pelas edges).
  IF COALESCE(current_setting('request.path', true), '') IN (
    '/rpc/exigir_aal2',
    '/rpc/get_public_tracking',
    '/rpc/get_public_tracking_events',
    '/rpc/is_public_tracking_enabled',
    '/rpc/registrar_crash_ui'
  ) THEN
    RETURN;
  END IF;
  -- Registro de aparelho roda logo apos a senha e dispara o e-mail de "novo dispositivo":
  -- e o aviso ao dono quando quem tem a senha para na tela do codigo. Sem PATCH/DELETE.
  IF current_setting('request.path', true) = '/known_devices'
     AND current_setting('request.method', true) IN ('GET', 'HEAD', 'POST') THEN
    RETURN;
  END IF;
  IF NOT public.exigir_aal2() THEN
    RAISE SQLSTATE 'PT403' USING
      MESSAGE = 'Segundo fator obrigatorio: digite o codigo do 2FA para continuar.',
      HINT = 'mfa_required';
  END IF;
END;
$function$
