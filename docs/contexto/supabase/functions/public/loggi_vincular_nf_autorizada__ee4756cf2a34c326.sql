CREATE OR REPLACE FUNCTION public.loggi_vincular_nf_autorizada(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_numero  text;
  v_nf_id   text;
  v_pedido  text;
  v_entrega uuid;
begin
  select nullif(btrim(i.dados->>'numero'), ''),
         nullif(btrim(i.ids->>'finance_nf_id'), ''),
         nullif(btrim(i.ids->>'champions_pedido_id'), '')
    into v_numero, v_nf_id, v_pedido
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  if v_numero is null or v_nf_id is null then
    perform public.loggi_registrar_falha('nf.autorizada', p_evento_id::text, 'nf_sem_numero_ou_id');
    return false;
  end if;

  select e.id into v_entrega
    from public.entregas e
   where e.nf_remessa = v_numero
     and e.deleted_at is null
     and (v_pedido is null
          or e.champions_pedido_id is null
          or e.champions_pedido_id = v_pedido)
   order by e.created_at
   limit 1;

  if v_entrega is null then
    perform public.loggi_registrar_falha('nf.autorizada', v_numero, 'nf_sem_entrega_no_loggi');
    return false;
  end if;

  update public.entregas
     set finance_nf_id = coalesce(finance_nf_id, v_nf_id)
   where id = v_entrega;

  return true;
end;
$function$
