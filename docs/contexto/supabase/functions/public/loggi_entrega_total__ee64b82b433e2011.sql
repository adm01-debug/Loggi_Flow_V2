CREATE OR REPLACE FUNCTION public.loggi_entrega_total(p_entrega_id uuid, p_pedido_id text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select not exists (
    select 1 from public.entregas e
     where e.champions_pedido_id = p_pedido_id
       and e.id <> p_entrega_id
       and e.deleted_at is null
       and e.status in ('aguardando_producao', 'pronto_despacho', 'cotacao_frete',
                        'nf_emitida', 'despachado', 'em_transito', 'saiu_entrega',
                        'ocorrencia')
  );
$function$
