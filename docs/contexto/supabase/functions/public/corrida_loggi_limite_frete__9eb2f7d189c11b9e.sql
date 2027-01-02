CREATE OR REPLACE FUNCTION public.corrida_loggi_limite_frete(p_corrida_id uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select greatest(
           coalesce(public.corrida_teto_automatico(), 150),
           coalesce(c.valor_maximo, 0)
         )
    from public.corridas_loggi c
   where c.id = p_corrida_id;
$function$
