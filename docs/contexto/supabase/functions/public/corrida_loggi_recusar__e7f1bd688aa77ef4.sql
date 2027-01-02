CREATE OR REPLACE FUNCTION public.corrida_loggi_recusar(p_loggi_corrida_id uuid, p_motivo text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_corrida public.corridas_loggi;
begin
  if not public.pode_aprovar_corrida(auth.uid()) then
    raise exception 'sem_permissao: so gestor ou admin recusa corrida'
      using errcode = '42501';
  end if;

  if btrim(coalesce(p_motivo, '')) = '' then
    raise exception 'motivo_obrigatorio: a recusa precisa de motivo'
      using errcode = '22023';
  end if;

  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    raise exception 'corrida_nao_encontrada: %', p_loggi_corrida_id using errcode = 'P0002';
  end if;

  if v_corrida.situacao in ('entregue', 'devolvida') then
    return 'ignorado_estado_final';
  end if;

  -- Recusar o que ja saiu para a rua nao cancela no Lalamove; a tela avisa.
  if v_corrida.publicada_em is not null then
    raise exception 'corrida_publicada: recusar so vale antes de publicar'
      using errcode = '22023';
  end if;

  if v_corrida.situacao <> 'aguardando_aprovacao' then
    raise exception 'nada_a_recusar: corrida esta %', v_corrida.situacao
      using errcode = '22023';
  end if;

  update public.corridas_loggi c
     set situacao = 'devolvida',
         recusado_por = auth.uid(),
         recusado_em = now(),
         recusa_motivo = btrim(p_motivo),
         motivo = btrim(p_motivo),
         atualizado_registro_em = now()
   where c.id = v_corrida.id;

  return 'recusada';
end;
$function$
