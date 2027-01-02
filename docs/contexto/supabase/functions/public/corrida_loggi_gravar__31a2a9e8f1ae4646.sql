CREATE OR REPLACE FUNCTION public.corrida_loggi_gravar(p_loggi_corrida_id uuid, p_tipo text, p_solicitada_em timestamp with time zone, p_paradas jsonb, p_valor_maximo numeric DEFAULT NULL::numeric, p_veiculo text DEFAULT NULL::text, p_volumes integer DEFAULT NULL::integer, p_peso_kg numeric DEFAULT NULL::numeric, p_valor_declarado numeric DEFAULT NULL::numeric, p_retirar_a_partir_de timestamp with time zone DEFAULT NULL::timestamp with time zone, p_concluir_ate timestamp with time zone DEFAULT NULL::timestamp with time zone, p_loggi_coleta_id uuid DEFAULT NULL::uuid, p_loggi_entrega_id uuid DEFAULT NULL::uuid, p_champions_pedido_id text DEFAULT NULL::text, p_supply_pedido_compra_id text DEFAULT NULL::text, p_champions_devolucao_id text DEFAULT NULL::text)
 RETURNS corridas_loggi
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_linha public.corridas_loggi;
  v_situacao text;
  v_teto_politica numeric;
begin
  -- Cada funcao confere o papel de auth.uid(): security definer sem guarda
  -- deixa qualquer sessao gravar corrida.
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'sem_permissao: so admin ou gestor grava corrida'
      using errcode = '42501';
  end if;
  if p_loggi_corrida_id is null then
    raise exception 'loggi_corrida_id_obrigatorio' using errcode = '22023';
  end if;
  if p_tipo is null or p_tipo not in ('coleta', 'entrega', 'devolucao', 'transferencia') then
    raise exception 'tipo_invalido: %', p_tipo using errcode = '22023';
  end if;
  if p_solicitada_em is null then
    raise exception 'solicitada_em_obrigatorio' using errcode = '22023';
  end if;
  -- Caso 5 do contrato: uma parada so nao vira corrida; a tela explica.
  if p_paradas is null
     or jsonb_typeof(p_paradas) <> 'array'
     or jsonb_array_length(p_paradas) < 2 then
    raise exception 'paradas_insuficientes: a corrida precisa de 2 ou mais paradas'
      using errcode = '22023';
  end if;
  -- Regra do dono: ate o teto da politica (R$ 150) contrata sem aprovacao;
  -- acima precisa de teto aprovado. O teto gravado nunca fica abaixo do teto
  -- da politica: senao quem grava poderia zerar a barreira ("teto 1, valor 1").
  -- A conferencia de verdade fica em `corrida_loggi_publicar`, o unico caminho
  -- para a rua. A politica de frete e da #1506, entao a leitura aqui e por SQL
  -- proprio e so quando existe: a gravacao nao depende daquela migration.
  select coalesce(
           (select nullif(btrim(c.valor), '')::jsonb ->> 'teto_automatico'
              from public.app_config c
             where c.chave = 'corrida.politica_frete')::numeric,
           150)
    into v_teto_politica;
  p_valor_maximo := greatest(coalesce(p_valor_maximo, 0), v_teto_politica);
  if p_valor_maximo <= 0 then
    raise exception 'valor_maximo_obrigatorio' using errcode = '22023';
  end if;
  v_situacao := 'pedida';

  insert into public.corridas_loggi (
    loggi_corrida_id, loggi_coleta_id, loggi_entrega_id,
    champions_pedido_id, supply_pedido_compra_id, champions_devolucao_id,
    tipo, veiculo, volumes, peso_kg, valor_declarado,
    retirar_a_partir_de, concluir_ate, valor_maximo, solicitada_em, paradas,
    situacao
  ) values (
    p_loggi_corrida_id, p_loggi_coleta_id, p_loggi_entrega_id,
    p_champions_pedido_id, p_supply_pedido_compra_id, p_champions_devolucao_id,
    p_tipo, p_veiculo, p_volumes, p_peso_kg, p_valor_declarado,
    p_retirar_a_partir_de, p_concluir_ate, p_valor_maximo, p_solicitada_em, p_paradas,
    v_situacao
  )
  on conflict (loggi_corrida_id) do nothing
  returning * into v_linha;

  -- Ja existia: devolve a mesma, sem mexer em andamento.
  -- `returning *` com `on conflict do nothing` nao popula a variavel do tipo
  -- linha: em PL/pgSQL quem fica NULL e o proprio registro, nao o campo. Por
  -- isso a busca e sempre feita depois, pelo id natural.
  select * into v_linha from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id;

  return v_linha;
end;
$function$
