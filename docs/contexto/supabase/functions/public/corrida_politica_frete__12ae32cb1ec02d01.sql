CREATE OR REPLACE FUNCTION public.corrida_politica_frete()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_json jsonb;
begin
  if not public.pode_aprovar_corrida(auth.uid()) then
    raise exception 'sem_permissao: politica de frete e da gestao de Logistica'
      using errcode = '42501';
  end if;

  select c.valor::jsonb into v_json
    from public.app_config c
   where c.chave = 'corrida.politica_frete';

  if v_json is null then
    v_json := jsonb_build_object(
      'teto_automatico', 150,
      'permite_rateio_por_valor', false,
      'rateio_por_valor_apenas_percentual', true
    );
  end if;

  return v_json || jsonb_build_object('pode_alterar', true);
exception
  when invalid_text_representation then
    return jsonb_build_object('teto_automatico', 150, 'pode_alterar', true);
end;
$function$
