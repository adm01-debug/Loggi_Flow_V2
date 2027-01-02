CREATE OR REPLACE FUNCTION public.loggi_vincular_coleta(p_coleta_id uuid, p_supply_pedido_compra_id text, p_itens jsonb DEFAULT '[]'::jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_existe boolean;
begin
  if nullif(btrim(coalesce(p_supply_pedido_compra_id, '')), '') is null then
    raise exception 'supply_pedido_compra_id_obrigatorio' using errcode = '22023';
  end if;

  select exists (select 1 from public.coletas c
                  where c.id = p_coleta_id and c.deleted_at is null)
    into v_existe;
  if not v_existe then
    raise exception 'coleta_inexistente: %', p_coleta_id using errcode = '22023';
  end if;

  if p_itens is not null and jsonb_typeof(p_itens) = 'array' then
    insert into public.coleta_itens (coleta_id, champions_item_id, quantidade, peso_kg)
    select p_coleta_id,
           i->>'champions_item_id',
           (i->>'quantidade')::numeric,
           nullif(i->>'peso_kg', '')::numeric
      from jsonb_array_elements(p_itens) i
     where nullif(i->>'champions_item_id', '') is not null
       and nullif(i->>'quantidade', '') is not null
    on conflict (coleta_id, champions_item_id)
    do update set quantidade = excluded.quantidade,
                  peso_kg    = coalesce(excluded.peso_kg, public.coleta_itens.peso_kg);
  end if;

  update public.coletas
     set supply_pedido_compra_id = coalesce(supply_pedido_compra_id, btrim(p_supply_pedido_compra_id))
   where id = p_coleta_id;

  return true;
end;
$function$
