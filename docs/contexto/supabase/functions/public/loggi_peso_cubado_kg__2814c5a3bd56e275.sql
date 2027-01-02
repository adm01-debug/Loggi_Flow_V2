CREATE OR REPLACE FUNCTION public.loggi_peso_cubado_kg(p_comprimento_cm numeric, p_largura_cm numeric, p_altura_cm numeric, p_volumes integer, p_fator numeric DEFAULT NULL::numeric)
 RETURNS numeric
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_fator  numeric := coalesce(p_fator, public.loggi_fator_cubagem_rodoviario());
  v_metros numeric;
BEGIN
  -- Sem as tres medidas nao ha cubagem: devolve NULL para o chamador cair no
  -- peso real, nunca 0 (que faria o frete sair de graca).
  IF coalesce(p_comprimento_cm, 0) <= 0
     OR coalesce(p_largura_cm, 0) <= 0
     OR coalesce(p_altura_cm, 0) <= 0
     OR v_fator <= 0 THEN
    RETURN NULL;
  END IF;

  v_metros := (p_comprimento_cm * p_largura_cm * p_altura_cm
               * greatest(coalesce(p_volumes, 1), 1)) / 1000000;

  RETURN round(v_metros * v_fator, 2);
END;
$function$
