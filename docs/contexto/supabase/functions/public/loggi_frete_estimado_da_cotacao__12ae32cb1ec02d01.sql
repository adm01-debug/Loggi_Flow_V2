CREATE OR REPLACE FUNCTION public.loggi_frete_estimado_da_cotacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.selecionada is not true or new.deleted_at is not null then
    return new;
  end if;

  update public.entregas
     set frete_estimado = new.valor,
         updated_at     = now()
   where id = new.entrega_id
     and frete_estimado is distinct from new.valor;

  return new;
end;
$function$
