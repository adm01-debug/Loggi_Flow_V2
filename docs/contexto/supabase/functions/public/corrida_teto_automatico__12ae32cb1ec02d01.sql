CREATE OR REPLACE FUNCTION public.corrida_teto_automatico()
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_teto numeric;
begin
  select nullif(btrim(c.valor), '')::jsonb ->> 'teto_automatico'
    into v_teto
    from public.app_config c
   where c.chave = 'corrida.politica_frete';

  if v_teto is null or v_teto <= 0 then
    return 150;
  end if;
  return v_teto;
exception
  when others then
    return 150;
end;
$function$
