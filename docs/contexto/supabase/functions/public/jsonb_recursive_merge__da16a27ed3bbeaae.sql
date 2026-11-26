CREATE OR REPLACE FUNCTION public.jsonb_recursive_merge(a jsonb, b jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
SELECT
  jsonb_object_agg(
    COALESCE(key_a, key_b),
    CASE
      WHEN val_a IS NULL THEN val_b
      WHEN val_b IS NULL THEN val_a
      WHEN jsonb_typeof(val_a) = 'object' AND jsonb_typeof(val_b) = 'object' THEN public.jsonb_recursive_merge(val_a, val_b)
      ELSE val_b
    END
  )
FROM jsonb_each(A) AS a(key_a, val_a)
FULL OUTER JOIN jsonb_each(B) AS b(key_b, val_b) ON key_a = key_b;
$function$
