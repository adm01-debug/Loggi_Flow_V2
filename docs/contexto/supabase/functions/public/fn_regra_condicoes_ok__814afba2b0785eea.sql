CREATE OR REPLACE FUNCTION public.fn_regra_condicoes_ok(p_condicoes jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  v_item    jsonb;
  v_ok      boolean;
  v_result  boolean;
  v_i       int := 0;
BEGIN
  IF p_condicoes IS NULL OR jsonb_typeof(p_condicoes) <> 'array' OR jsonb_array_length(p_condicoes) = 0 THEN
    RETURN true;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_condicoes) LOOP
    v_ok := public.fn_regra_condicao_ok(v_item, p_dados);
    IF v_i = 0 THEN
      v_result := v_ok;
    ELSIF v_item->>'logicalOperator' = 'OR' THEN
      v_result := v_result OR v_ok;
    ELSE
      v_result := v_result AND v_ok;
    END IF;
    v_i := v_i + 1;
  END LOOP;

  RETURN COALESCE(v_result, true);
END;
$function$
