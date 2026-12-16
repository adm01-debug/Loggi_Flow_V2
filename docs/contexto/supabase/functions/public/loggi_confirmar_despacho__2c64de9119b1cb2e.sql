CREATE OR REPLACE FUNCTION public.loggi_confirmar_despacho(p_entrega_id uuid, p_despacho_limite date, p_motivo_codigo text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_entrega uuid;
begin
  if p_despacho_limite is null then
    raise exception 'despacho_limite_obrigatorio' using errcode = '22023';
  end if;

  select e.id into v_entrega
    from public.entregas e
   where e.id = p_entrega_id and e.deleted_at is null;
  if v_entrega is null then
    raise exception 'entrega_inexistente: %', p_entrega_id using errcode = '22023';
  end if;

  update public.entregas
     set despacho_limite              = p_despacho_limite,
         despacho_limite_motivo       = nullif(btrim(coalesce(p_motivo_codigo, '')), ''),
         despacho_limite_confirmado_em = now(),
         updated_at                   = now()
   where id = v_entrega;

  return true;
end;
$function$
