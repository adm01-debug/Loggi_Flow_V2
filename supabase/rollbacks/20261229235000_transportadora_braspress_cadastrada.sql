-- Volta da migration 20261229235000_transportadora_braspress_cadastrada.
--
-- Nao apaga a linha: se a Braspress ja recebeu envio, `envios_transportadora`
-- aponta para ela e apagar deixa envio orfao. Em vez disso desliga o cadastro
-- (api_disponivel=false, homologada=false) e tira o codigo estavel, o que faz a
-- rotina voltar a responder TRANSPORTADORA_NAO_CADASTRADA em vez de operar com
-- dado que o dono decidiu remover.
--
-- Se a linha nao tiver nenhum envio, ela sai de verdade — e ai nada fica orfao.

DO $$
DECLARE
  v_id uuid;
  v_envios integer;
BEGIN
  SELECT id INTO v_id
    FROM public.transportadoras
   WHERE codigo_integracao = 'braspress'
     AND deleted_at IS NULL;

  IF v_id IS NULL THEN
    RAISE NOTICE 'Nada a reverter: nao ha transportadora com codigo_integracao = braspress.';
    RETURN;
  END IF;

  SELECT count(*) INTO v_envios
    FROM public.envios_transportadora
   WHERE transportadora_id = v_id;

  IF v_envios = 0 THEN
    DELETE FROM public.transportadoras WHERE id = v_id;
    RAISE NOTICE 'Braspress removida (sem envios vinculados).';
  ELSE
    UPDATE public.transportadoras
       SET codigo_integracao = NULL,
           api_disponivel = false,
           homologada = false,
           updated_at = now()
     WHERE id = v_id;
    RAISE NOTICE 'Braspress desligada (mantida: % envios vinculados).', v_envios;
  END IF;
END
$$;
