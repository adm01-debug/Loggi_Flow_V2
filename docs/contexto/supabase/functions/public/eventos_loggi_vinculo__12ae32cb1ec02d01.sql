CREATE OR REPLACE FUNCTION public.eventos_loggi_vinculo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public.loggi_processar_inbox(new.evento_id);
  return null;
end;
$function$
