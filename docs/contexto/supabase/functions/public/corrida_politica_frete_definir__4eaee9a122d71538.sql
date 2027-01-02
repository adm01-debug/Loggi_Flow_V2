CREATE OR REPLACE FUNCTION public.corrida_politica_frete_definir(p_teto_automatico numeric, p_permite_rateio_por_valor boolean DEFAULT false, p_rateio_por_valor_apenas_percentual boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_novo jsonb;
  v_email text;
begin
  if not public.pode_aprovar_corrida(auth.uid()) then
    raise exception 'sem_permissao: so gestor ou admin altera a politica de frete'
      using errcode = '42501';
  end if;

  if p_teto_automatico is null or p_teto_automatico <= 0 then
    raise exception 'teto_invalido: o teto automatico precisa ser maior que zero'
      using errcode = '22023';
  end if;
  if p_teto_automatico > 100000 then
    raise exception 'teto_invalido: % parece engano (maximo R$ 100.000)', p_teto_automatico
      using errcode = '22023';
  end if;

  select p.email into v_email from public.profiles p where p.id = auth.uid();

  v_novo := jsonb_build_object(
    'teto_automatico', p_teto_automatico,
    'permite_rateio_por_valor', coalesce(p_permite_rateio_por_valor, false),
    'rateio_por_valor_apenas_percentual', coalesce(p_rateio_por_valor_apenas_percentual, true),
    'atualizado_por', auth.uid(),
    'atualizado_por_email', v_email,
    'atualizado_em', now()
  );

  insert into public.app_config (chave, valor)
  values ('corrida.politica_frete', v_novo::text)
  on conflict (chave) do update set valor = excluded.valor;

  return v_novo;
end;
$function$
