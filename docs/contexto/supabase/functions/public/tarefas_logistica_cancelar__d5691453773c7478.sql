CREATE OR REPLACE FUNCTION public.tarefas_logistica_cancelar(p_id uuid, p_motivo text)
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
  if nullif(btrim(p_motivo), '') is null then
    raise exception 'motivo_obrigatorio: cancelar a tarefa exige o motivo' using errcode = '22023';
  end if;

  update public.tarefas_logistica
     set status = 'cancelada',
         cancelada_em = now(),
         cancelada_por = v_uid,
         motivo_cancelamento = btrim(p_motivo),
         updated_at = now()
   where id = p_id and status = 'aberta'
  returning * into v_t;

  if v_t.id is null then
    raise exception 'tarefa_nao_aberta: % (nao existe ou ja foi fechada)', p_id using errcode = '55000';
  end if;
  return v_t;
end;
$function$
