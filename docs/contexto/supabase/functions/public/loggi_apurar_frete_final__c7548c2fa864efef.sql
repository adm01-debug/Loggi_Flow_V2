CREATE OR REPLACE FUNCTION public.loggi_apurar_frete_final(p_entrega_id uuid, p_frete_real numeric, p_frete_estimado numeric DEFAULT NULL::numeric)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_entrega uuid;
begin
  if p_frete_real is null or p_frete_real < 0 then
    raise exception 'frete_real_invalido: %', p_frete_real using errcode = '22023';
  end if;

  select e.id into v_entrega
    from public.entregas e
   where e.id = p_entrega_id and e.deleted_at is null;
  if v_entrega is null then
    raise exception 'entrega_inexistente: %', p_entrega_id using errcode = '22023';
  end if;

  update public.entregas
     set valor_frete              = p_frete_real,
         frete_estimado           = coalesce(p_frete_estimado, frete_estimado),
         frete_final_apurado_em   = now(),
         updated_at               = now()
   where id = v_entrega;

  return true;
end;
$function$
