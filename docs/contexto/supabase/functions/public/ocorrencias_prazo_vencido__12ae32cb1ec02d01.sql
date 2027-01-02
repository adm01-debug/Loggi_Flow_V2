CREATE OR REPLACE FUNCTION public.ocorrencias_prazo_vencido()
 RETURNS TABLE(id uuid, entrega_id uuid, tipo_ocorrencia text, responsavel_id uuid, prazo_em timestamp with time zone, horas_atraso numeric, avisos integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT o.id, o.entrega_id, o.tipo_ocorrencia, o.responsavel_id, o.prazo_em,
         round(extract(epoch FROM (now() - o.prazo_em)) / 3600.0, 1),
         o.avisos
    FROM public.ocorrencias o
   WHERE o.deleted_at IS NULL
     AND o.encerrada_em IS NULL
     AND o.resolvida IS NOT TRUE
     AND o.prazo_em IS NOT NULL
     AND o.prazo_em < now()
     AND (public.pode_operar_ocorrencia(auth.uid())
          OR public.has_role(auth.uid(), 'admin'::public.app_role))
   ORDER BY o.prazo_em;
$function$
