CREATE OR REPLACE FUNCTION public.exigir_aal2()
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_aal text := COALESCE(auth.jwt() ->> 'aal', 'aal1');
  v_tem_fator boolean;
BEGIN
  -- Sem sessao nao ha o que avaliar: quem chama decide pelo `auth.uid() IS NOT NULL`.
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.mfa_factors f
    WHERE f.user_id = v_uid
      AND f.status = 'verified'
  ) INTO v_tem_fator;

  -- Sem fator cadastrado, exigir aal2 seria travar o usuario fora do proprio sistema.
  -- A seguranca aqui vem de o usuario ter o privilegio de cadastrar o fator (item 1 do
  -- portao do cliente); quando ele cadastra, esta funcao passa a cobrar.
  IF NOT v_tem_fator THEN
    RETURN true;
  END IF;

  RETURN v_aal = 'aal2';
END;
$function$
