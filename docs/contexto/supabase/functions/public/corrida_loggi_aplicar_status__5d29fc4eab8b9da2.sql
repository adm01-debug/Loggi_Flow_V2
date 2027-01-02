CREATE OR REPLACE FUNCTION public.corrida_loggi_aplicar_status(p_chave_unica text, p_loggi_corrida_id uuid, p_lalamove_corrida_id uuid, p_lalamove_order_id text, p_status text, p_atualizado_em timestamp with time zone, p_motorista_primeiro_nome text DEFAULT NULL::text, p_veiculo_placa text DEFAULT NULL::text, p_custo numeric DEFAULT NULL::numeric, p_motivo text DEFAULT NULL::text, p_dados jsonb DEFAULT '{}'::jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_corrida public.corridas_loggi;
  v_status text := upper(btrim(coalesce(p_status, '')));
  v_novo text;

begin
  -- Quem aplica status e o webhook (service_role) ou admin/gestor; anonimo nao
  -- muda corrida. Esta funcao e reescrita inteira aqui (secao 7): sem a guarda
  -- neste corpo, quem substitui a versao da #1504 reabre a escrita para
  -- qualquer usuario logado, mesmo com o GRANT antigo revogado.
  if auth.uid() is not null
     and not public.has_role(auth.uid(), 'admin'::public.app_role)
     and not public.pode_aprovar_corrida(auth.uid()) then
    raise exception 'sem_permissao: so admin, gestor, ou o webhook aplica status'
      using errcode = '42501';
  end if;
  if btrim(coalesce(p_chave_unica, '')) = '' then
    raise exception 'chave_negocio_obrigatoria: corrida.status' using errcode = '22023';
  end if;

  -- Regra 5: sem id do Loggi nao ha corrida para atualizar.
  if p_loggi_corrida_id is null then
    begin
      perform public.eventos_publicar(
        'corridas_loggi.orfao',
        'loggi_flow',
        jsonb_build_object(
          'chave_unica', p_chave_unica,
          'status', v_status,
          'dados', coalesce(p_dados, '{}'::jsonb)
        ),
        jsonb_build_object(
          'loggi_corrida_id', null,
          'lalamove_corrida_id', p_lalamove_corrida_id
        ),
        'corrida:' || p_chave_unica || ':orfao',
        1
      );
    exception when others then
      -- O aviso do orfao nao pode derrubar a aplicacao do status.
      raise warning 'aviso_orfao_falhou: %', sqlerrm;
    end;
    return 'orfao_sem_id';
  end if;

  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    begin
      perform public.eventos_publicar(
        'corridas_loggi.orfao',
        'loggi_flow',
        jsonb_build_object(
          'chave_unica', p_chave_unica,
          'status', v_status,
          'dados', coalesce(p_dados, '{}'::jsonb)
        ),
        jsonb_build_object(
          'loggi_corrida_id', p_loggi_corrida_id,
          'lalamove_corrida_id', p_lalamove_corrida_id
        ),
        'corrida:' || p_chave_unica || ':orfao',
        1
      );
    exception when others then
      -- O aviso do orfao nao pode derrubar a aplicacao do status.
      raise warning 'aviso_orfao_falhou: %', sqlerrm;
    end;
    return 'orfao_id_desconhecido';
  end if;

  -- Regra 2: estado final nao volta atras.
  if v_corrida.situacao in ('entregue', 'devolvida') then
    return 'ignorado_estado_final';
  end if;

  -- Defeito 3 do laudo: corrida barrada pelo teto nao anda com o status do
  -- Lalamove. O aviso fica guardado e e aplicado na aprovacao. Se ainda nao
  -- ha motorista a caminho (pedida/publicada/procurando), nada mudaria mesmo.
  if v_corrida.situacao = 'aguardando_aprovacao' then
    -- O aviso nao ganha tabela: sai como evento (`corridas_loggi.aguardando`,
    -- chave unica por corrida e carimbo) e volta pelo webhook quando a corrida
    -- for aprovada. O outbox resolve a repeticao do proprio aviso.
    begin
      perform public.eventos_publicar(
        'corridas_loggi.aguardando',
        'loggi_flow',
        jsonb_build_object(
          'chave_unica', p_chave_unica,
          'status', v_status,
          'atualizado_em', p_atualizado_em,
          'dados', coalesce(p_dados, '{}'::jsonb)
        ),
        jsonb_build_object(
          'loggi_corrida_id', p_loggi_corrida_id,
          'lalamove_corrida_id', p_lalamove_corrida_id
        ),
        'corrida:' || p_loggi_corrida_id::text || ':aguardando',
        1
      );
    exception when others then
      raise warning 'aviso_aguardando_falhou: %', sqlerrm;
    end;
    return 'guardado:aguardando_aprovacao';
  end if;

  -- Regra 2: fora de ordem — aviso com carimbo mais velho que o ultimo aplicado.
  if p_atualizado_em is not null
     and v_corrida.atualizado_em is not null
     and p_atualizado_em < v_corrida.atualizado_em then
    return 'ignorado_fora_de_ordem';
  end if;

  v_novo := case v_status
    when 'ASSIGNING_DRIVER' then 'procurando_motorista'
    when 'ON_GOING'         then 'a_caminho'
    when 'PICKED_UP'        then 'coletada'
    when 'COMPLETED'        then 'entregue'
    when 'CANCELED'         then 'devolvida'
    when 'CANCELLED'        then 'devolvida'   -- as duas grafias valem
    when 'EXPIRED'          then 'devolvida'
    when 'REJECTED'         then 'devolvida'
    else null
  end;

  if v_novo is null then
    -- Status desconhecido: guarda o aviso e nao inventa andamento.
    begin
      perform public.eventos_publicar(
        'corridas_loggi.orfao',
        'loggi_flow',
        jsonb_build_object(
          'chave_unica', p_chave_unica,
          'status', v_status,
          'dados', coalesce(p_dados, '{}'::jsonb)
        ),
        jsonb_build_object(
          'loggi_corrida_id', p_loggi_corrida_id,
          'lalamove_corrida_id', p_lalamove_corrida_id
        ),
        'corrida:' || p_chave_unica || ':orfao',
        1
      );
    exception when others then
      -- O aviso do orfao nao pode derrubar a aplicacao do status.
      raise warning 'aviso_orfao_falhou: %', sqlerrm;
    end;
    return 'status_desconhecido';
  end if;

  -- Regra 3: COMPLETED sem PICKED_UP antes vale como coletado e entregue.

  update public.corridas_loggi c
     set situacao = v_novo,
         lalamove_corrida_id = coalesce(p_lalamove_corrida_id, c.lalamove_corrida_id),
         lalamove_order_id   = coalesce(p_lalamove_order_id, c.lalamove_order_id),
         -- Regra do contrato: primeiro nome e placa so a partir de ON_GOING.
         motorista_primeiro_nome = case
           when v_novo in ('a_caminho', 'coletada', 'entregue')
             then coalesce(nullif(btrim(coalesce(p_motorista_primeiro_nome, '')), ''), c.motorista_primeiro_nome)
           else c.motorista_primeiro_nome end,
         veiculo_placa = case
           when v_novo in ('a_caminho', 'coletada', 'entregue')
             then coalesce(nullif(btrim(coalesce(p_veiculo_placa, '')), ''), c.veiculo_placa)
           else c.veiculo_placa end,
         -- Regra do dinheiro: custo so em COMPLETED, e o segundo COMPLETED nao
         -- reescreve o valor ja gravado (caso 14).
         custo = case
           when v_novo = 'entregue' then coalesce(c.custo, p_custo)
           else c.custo end,
         motivo = case when v_novo = 'devolvida' then coalesce(p_motivo, c.motivo) else c.motivo end,
         atualizado_em = coalesce(p_atualizado_em, c.atualizado_em),
         atualizado_registro_em = now()
   where c.id = v_corrida.id;

  return 'aplicado:' || v_novo;
end;
$function$
