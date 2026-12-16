CREATE OR REPLACE FUNCTION public.chave_nfe_valida(p_chave text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_digitos text;
  v_soma integer := 0;
  v_peso integer := 2;
  v_resto integer;
  v_dv integer;
BEGIN
  IF p_chave IS NULL THEN
    RETURN false;
  END IF;
  v_digitos := regexp_replace(p_chave, '\D', '', 'g');
  IF length(v_digitos) <> 44 THEN
    RETURN false;
  END IF;

  -- 43 primeiros digitos, da direita para a esquerda, peso 2..9 ciclico.
  FOR i IN REVERSE 43..1 LOOP
    v_soma := v_soma + (substr(v_digitos, i, 1)::integer * v_peso);
    v_peso := v_peso + 1;
    IF v_peso > 9 THEN
      v_peso := 2;
    END IF;
  END LOOP;

  v_resto := v_soma % 11;
  v_dv := CASE WHEN v_resto < 2 THEN 0 ELSE 11 - v_resto END;

  RETURN v_dv = substr(v_digitos, 44, 1)::integer;
END;
$function$
