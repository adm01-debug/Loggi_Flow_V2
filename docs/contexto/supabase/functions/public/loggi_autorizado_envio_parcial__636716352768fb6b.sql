CREATE OR REPLACE FUNCTION public.loggi_autorizado_envio_parcial(p_pedido text, p_item text)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(sum(a.quantidade), 0)
    from public.envio_parcial_autorizacoes a
   where a.champions_pedido_id = p_pedido
     and a.champions_item_id = p_item
     and a.cancelada_em is null;
$function$
