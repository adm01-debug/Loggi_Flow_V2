CREATE OR REPLACE FUNCTION public.eventos_loggi_coleta_toque()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.coletas
     set supply_pedido_compra_id = supply_pedido_compra_id
   where id = new.coleta_id;
  return null;
end;
$function$
