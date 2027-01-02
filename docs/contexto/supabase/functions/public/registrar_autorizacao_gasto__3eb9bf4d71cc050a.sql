CREATE OR REPLACE FUNCTION public.registrar_autorizacao_gasto(p_tipo text, p_referencia_id uuid, p_valor numeric, p_motivo text, p_detalhe jsonb DEFAULT '{}'::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_usuario uuid := auth.uid();
begin
  if p_tipo not in ('compra_frete', 'estorno', 'devolucao', 'disparo') then
    raise exception 'tipo_autorizacao_invalido: %', p_tipo using errcode = '22023';
  end if;
  if p_motivo is null or length(btrim(p_motivo)) < 5 then
    raise exception 'motivo_obrigatorio' using errcode = '22023';
  end if;
  if v_usuario is not null and not public.tem_alcada_financeira(v_usuario) then
    raise exception 'sem_alcada: autorizacao de gasto exige alcada financeira'
      using errcode = '42501';
  end if;

  insert into public.autorizacoes_gasto
    (tipo, referencia_id, valor, motivo, autorizado_por, detalhe)
  values
    (p_tipo, p_referencia_id, p_valor, btrim(p_motivo), v_usuario, coalesce(p_detalhe, '{}'::jsonb))
  returning id into v_id;

  return v_id;
end;
$function$
