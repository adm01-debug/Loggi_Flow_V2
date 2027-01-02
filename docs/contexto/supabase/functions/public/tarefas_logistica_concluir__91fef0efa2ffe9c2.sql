CREATE OR REPLACE FUNCTION public.tarefas_logistica_concluir(p_id uuid, p_observacao text DEFAULT NULL::text)
 RETURNS tarefas_logistica
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_t public.tarefas_logistica;
  v_uid uuid := auth.uid();
begin
  if not public.pode_planejar_frete(v_uid) then
    raise exception 'sem_permissao: planejar o frete e da Logistica' using errcode = '42501';
  end if;

  update public.tarefas_logistica
     set status = 'concluida',
         concluida_em = now(),
         concluida_por = v_uid,
         observacao = coalesce(nullif(btrim(p_observacao), ''), observacao),
         updated_at = now()
   where id = p_id and status = 'aberta'
  returning * into v_t;

  if v_t.id is null then
    raise exception 'tarefa_nao_aberta: % (nao existe ou ja foi fechada)', p_id using errcode = '55000';
  end if;
  return v_t;
end;
$function$
