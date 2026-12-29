CREATE OR REPLACE FUNCTION public.loggi_registrar_falha(p_tipo text, p_chave text, p_motivo text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
  select p_tipo, p_chave, 'loggi_flow', p_motivo
   where not exists (
     select 1 from public.evento_publicacao_falha f
      where f.tipo = p_tipo
        and f.chave_negocio is not distinct from p_chave
        and f.origem = 'loggi_flow'
        and f.motivo = p_motivo
   );
$function$
