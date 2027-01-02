CREATE OR REPLACE FUNCTION public.autorizacoes_gasto_nao_se_apaga()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  raise exception 'autorizacao de gasto e prova: nao se apaga nem se trunca (quem autorizou o dinheiro fica registrado)'
    using errcode = '42501';
end;
$function$
