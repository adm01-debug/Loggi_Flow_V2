CREATE OR REPLACE FUNCTION public.fn_regra_condicao_ok(p_cond jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  v_campo   text := p_cond->>'field';
  v_op      text := p_cond->>'operator';
  v_alvo    text := p_cond->>'value';
  v_valor   jsonb := p_dados -> v_campo;
  v_texto   text;
  v_vazio   boolean;
BEGIN
  v_texto := CASE
    WHEN v_valor IS NULL OR v_valor = 'null'::jsonb THEN NULL
    WHEN jsonb_typeof(v_valor) = 'string' THEN v_valor #>> '{}'
    ELSE v_valor::text
  END;
  -- "vazio" tem o mesmo sentido do cliente: NULL, ausente ou ''.
  v_vazio := v_texto IS NULL OR v_texto = '';

  RETURN CASE v_op
    WHEN 'equals' THEN
      CASE WHEN v_texto IS NOT NULL AND v_alvo IS NOT NULL
           THEN v_texto = v_alvo ELSE false END
    WHEN 'not_equals' THEN
      -- String(undefined) !== String(x) e verdadeiro no cliente; aqui, campo ausente
      -- conta como diferente de qualquer alvo preenchido.
      CASE WHEN v_alvo IS NULL THEN v_texto IS NOT NULL
           ELSE COALESCE(v_texto <> v_alvo, true) END
    WHEN 'contains' THEN
      CASE WHEN v_alvo IS NULL THEN false
           ELSE position(lower(v_alvo) IN lower(COALESCE(v_texto, ''))) > 0 END
    WHEN 'greater_than' THEN
      (v_texto ~ '^-?[0-9]+(\.[0-9]+)?$') AND (v_alvo ~ '^-?[0-9]+(\.[0-9]+)?$')
      AND v_texto::numeric > v_alvo::numeric
    WHEN 'less_than' THEN
      (v_texto ~ '^-?[0-9]+(\.[0-9]+)?$') AND (v_alvo ~ '^-?[0-9]+(\.[0-9]+)?$')
      AND v_texto::numeric < v_alvo::numeric
    WHEN 'is_empty' THEN v_vazio
    WHEN 'is_not_empty' THEN NOT v_vazio
    ELSE false
  END;
END;
$function$
