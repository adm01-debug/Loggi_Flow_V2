CREATE OR REPLACE FUNCTION public.loggi_reprocessar_inbox(p_limite integer DEFAULT 500)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id    uuid;
  v_total int := 0;
begin
  for v_id in select i.evento_id
                from public.evento_inbox i
               where i.processado_em is null
                 and (i.tipo like 'nf.autorizada%'
                   or i.tipo like 'romaneio.pronto%'
                   or i.tipo like 'pedido.prazo_iniciado%')
               order by i.recebido_em
               limit greatest(coalesce(p_limite, 500), 1)
  loop
    if public.loggi_processar_inbox(v_id) then
      v_total := v_total + 1;
    end if;
  end loop;
  return v_total;
end;
$function$
