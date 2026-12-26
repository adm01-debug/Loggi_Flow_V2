CREATE OR REPLACE FUNCTION public.loggi_fornecedor_do_evento(p_nome text, p_cnpj text, p_endereco text, p_cidade text, p_estado text, p_cep text, p_contato_nome text, p_contato_telefone text, p_contato_email text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id    uuid;
  v_cnpj  text := nullif(regexp_replace(coalesce(p_cnpj, ''), '\D', '', 'g'), '');
begin
  if v_cnpj is not null then
    select f.id into v_id
      from public.fornecedores f
     where f.deleted_at is null
       and regexp_replace(coalesce(f.cnpj, ''), '\D', '', 'g') = v_cnpj
     limit 1;
  end if;

  if v_id is null and nullif(btrim(coalesce(p_nome, '')), '') is not null then
    select f.id into v_id
      from public.fornecedores f
     where f.deleted_at is null
       and v_cnpj is null
       and lower(btrim(f.razao_social)) = lower(btrim(p_nome))
     order by f.created_at
     limit 1;
  end if;

  if v_id is not null then
    update public.fornecedores
       set cnpj             = coalesce(nullif(cnpj, ''), v_cnpj),
           endereco_completo = coalesce(nullif(endereco_completo, ''), nullif(btrim(p_endereco), '')),
           cidade            = coalesce(nullif(cidade, ''), nullif(btrim(p_cidade), '')),
           estado            = coalesce(nullif(estado, ''), nullif(upper(btrim(p_estado)), '')),
           cep               = coalesce(nullif(cep, ''), nullif(btrim(p_cep), '')),
           contato_nome      = coalesce(nullif(contato_nome, ''), nullif(btrim(p_contato_nome), '')),
           contato_telefone  = coalesce(nullif(contato_telefone, ''), nullif(btrim(p_contato_telefone), '')),
           contato_email     = coalesce(nullif(contato_email, ''), nullif(btrim(p_contato_email), ''))
     where id = v_id;
    return v_id;
  end if;

  insert into public.fornecedores (razao_social, cnpj, endereco_completo, cidade, estado, cep,
                                   contato_nome, contato_telefone, contato_email)
  values (btrim(p_nome), v_cnpj, coalesce(nullif(btrim(p_endereco), ''), '-'),
          nullif(btrim(p_cidade), ''), nullif(upper(btrim(p_estado)), ''), nullif(btrim(p_cep), ''),
          nullif(btrim(p_contato_nome), ''), nullif(btrim(p_contato_telefone), ''),
          nullif(btrim(p_contato_email), ''))
  returning id into v_id;

  return v_id;
end;
$function$
