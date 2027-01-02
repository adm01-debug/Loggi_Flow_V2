CREATE OR REPLACE FUNCTION public.logistica_reversa_exige_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_usuario uuid := auth.uid();
begin
  -- service_role (servidor) nao tem auth.uid(): passa, e o registro carrega
  -- created_by de quem originou a chamada.
  if v_usuario is null then
    return new;
  end if;

  if not public.tem_alcada_financeira(v_usuario) then
    -- Sem alcada, so duas coisas passam: abrir o proprio pedido sem dinheiro
    -- e cancelar o proprio pedido. Aprovacao e valor sao recusa aqui, nao na
    -- tela. `raise` de proposito: policy nao consegue segurar isto sozinha.
    if tg_op = 'INSERT' then
      if new.created_by is distinct from v_usuario then
        raise exception 'sem_alcada: devolucao so pode ser aberta em nome de quem abriu'
          using errcode = '42501';
      end if;
      if coalesce(new.valor_estorno, 0) <> 0 then
        raise exception 'sem_alcada: abrir devolucao com valor de estorno exige alcada financeira'
          using errcode = '42501';
      end if;
      if new.status is distinct from 'pendente' then
        raise exception 'sem_alcada: devolucao nasce pendente'
          using errcode = '42501';
      end if;
      return new;
    end if;

    if new.valor_estorno is distinct from old.valor_estorno then
      raise exception 'sem_alcada: alterar valor de estorno exige alcada financeira'
        using errcode = '42501';
    end if;
    if new.status is distinct from old.status and new.status <> 'cancelado' then
      raise exception 'sem_alcada: mudar status da devolucao para % exige alcada', new.status
        using errcode = '42501';
    end if;
    return new;
  end if;

  if new.status = 'aprovado'
     and (old.status is distinct from 'aprovado')
     and coalesce(new.valor_estorno, 0) = 0 then
    raise exception 'estorno_sem_valor: aprovar devolucao exige valor de estorno'
      using errcode = '22023';
  end if;

  return new;
end;
$function$
