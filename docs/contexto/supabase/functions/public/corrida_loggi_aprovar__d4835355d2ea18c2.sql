CREATE OR REPLACE FUNCTION public.corrida_loggi_aprovar(p_loggi_corrida_id uuid, p_valor_maximo numeric, p_motivo text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_corrida public.corridas_loggi;
  v_evento uuid;
begin
  if not public.pode_aprovar_corrida(auth.uid()) then
    raise exception 'sem_permissao: so gestor ou admin aprova corrida'
      using errcode = '42501';
  end if;

  if p_valor_maximo is null or p_valor_maximo <= 0 then
    raise exception 'valor_maximo_obrigatorio' using errcode = '22023';
  end if;

  if btrim(coalesce(p_motivo, '')) = '' then
    raise exception 'motivo_obrigatorio: a aprovacao precisa de motivo'
      using errcode = '22023';
  end if;

  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    raise exception 'corrida_nao_encontrada: %', p_loggi_corrida_id using errcode = 'P0002';
  end if;

  if v_corrida.situacao in ('entregue', 'devolvida') then
    raise exception 'corrida_encerrada: % (%)', p_loggi_corrida_id, v_corrida.situacao
      using errcode = '22023';
  end if;

  if v_corrida.publicada_em is not null then
    select o.evento_id into v_evento from public.outbox o
     where o.tipo = 'corrida.solicitada'
       and o.chave_unica = 'corrida:' || v_corrida.loggi_corrida_id::text || ':solicitada';
    return v_evento;
  end if;

  if v_corrida.situacao <> 'aguardando_aprovacao' then
    raise exception 'nada_a_aprovar: corrida esta %', v_corrida.situacao
      using errcode = '22023';
  end if;

  if p_valor_maximo < v_corrida.valor_maximo then
    raise exception 'teto_abaixo_do_vigente: aprovado % < atual %',
      p_valor_maximo, v_corrida.valor_maximo using errcode = '22023';
  end if;

  update public.corridas_loggi c
     set valor_maximo = p_valor_maximo,
         aprovado_por = auth.uid(),
         aprovado_em = now(),
         aprovacao_motivo = btrim(p_motivo),
         recusado_por = null,
         recusado_em = null,
         recusa_motivo = null,
         atualizado_registro_em = now()
   where c.id = v_corrida.id;

  v_evento := private.corrida_loggi_publicar_liberada(p_loggi_corrida_id, p_valor_maximo);

  return v_evento;
end;
$function$
