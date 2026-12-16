CREATE OR REPLACE FUNCTION public.eventos_loggi_entrega_toque()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.entregas
     set champions_pedido_id = champions_pedido_id
   where id = new.entrega_id;
  return null;
end;
$function$
