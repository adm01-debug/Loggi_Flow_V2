CREATE OR REPLACE FUNCTION public.loggi_cancelar_envio_parcial(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_pedido text;
begin
  select i.ids->>'champions_pedido_id' into v_pedido
    from public.evento_inbox i where i.evento_id = p_evento_id;
  if v_pedido is null then
    return false;
  end if;
  v_pedido := nullif(btrim(v_pedido), '');
  if v_pedido is null then
    return false;
  end if;

  if to_regclass('public.envio_parcial_autorizacoes') is null
     or to_regclass('public.pedido_itens') is null then
    return false;
  end if;

  update public.envio_parcial_autorizacoes
     set cancelada_em = coalesce(cancelada_em, now())
   where champions_pedido_id = v_pedido
     and cancelada_em is null;
  -- Pedido cancelado nao segue contando como total valido na conferencia: os
  -- itens dele tambem ficam marcados (sem apagar a linha).
  update public.pedido_itens
     set cancelado_em = coalesce(cancelado_em, now())
   where pedido_id = v_pedido
     and cancelado_em is null;
  return true;
end;
$function$
