-- Etapa 088 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS — timeline no
-- rastreio público.
--
-- PROBLEMA MEDIDO (2026-12-18): a página pública (`src/pages/RastreamentoPublico.tsx`,
-- rotas `/rastrear` e `/rastrear/:trackingCode`, ambas `publica: true`) lê só o
-- RPC `get_public_tracking`, que devolve **uma linha de estado** — número,
-- status, previsão, datas, recebedor, endereço, link. A trilha que a Fase 5
-- grava em `eventos_rastreio` não tem como chegar lá: o role `anon` não tem (e
-- não deve ter) SELECT na tabela. Resultado: o cliente vê o status de agora e
-- precisa abrir o site da transportadora para ver o caminho.
--
-- O QUE ENTRA: uma função nova, `get_public_tracking_events(p_code text)`, que
-- devolve só a trilha normalizada da entrega achada pelo mesmo código.
--
-- SECURITY DEFINER justificado: mesmo motivo e mesmo desenho do
-- `get_public_tracking` (20261206140807) — o rastreio público é consultado pelo
-- role `anon`, que não tem SELECT em `eventos_rastreio` nem
-- `envios_transportadora`. A função devolve **apenas** instante, fase canônica e
-- descrição dos eventos de UMA entrega, achada pelo código informado:
--   * nada de `raw` (payload bruto da transportadora), `motivo`, ids internos,
--     `fonte` ou qualquer coluna de `entregas`/`clientes`;
--   * sem dado financeiro, sem contato, sem documento;
--   * `search_path = public` fixo, como as demais.
-- A exposição é menos sensível do que a que já existe: `get_public_tracking` já
-- devolve ao `anon` o nome do recebedor e o endereço de entrega. Aqui só entra
-- texto de evento ("Saiu para entrega", "Em transferência").
--
-- LIMITE de 200 eventos: trilha de frete não passa de algumas dezenas; o teto
-- existe para a função não virar consulta aberta se alguém gravar em excesso.
--
-- Rollback: supabase/rollbacks/20261218021000_rollback_get_public_tracking_events.sql

CREATE OR REPLACE FUNCTION public.get_public_tracking_events(p_code text)
 RETURNS TABLE(
   ocorrido_em timestamp with time zone,
   fase text,
   descricao text
 )
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH entrega_alvo AS (
    SELECT e.id
    FROM public.entregas e
    WHERE (e.codigo_rastreamento = p_code OR e.nf_remessa = p_code OR e.numero_entrega = p_code)
      AND e.deleted_at IS NULL
    ORDER BY e.updated_at DESC NULLS LAST, e.created_at DESC
    LIMIT 1
  ),
  envio_vigente AS (
    -- Mesma regra da tabela: o vigente e o nao cancelado mais recente.
    SELECT env.id
    FROM public.envios_transportadora env
    JOIN entrega_alvo ea ON env.entrega_id = ea.id
    WHERE env.deleted_at IS NULL
      AND env.cancelado_em IS NULL
    ORDER BY env.created_at DESC
    LIMIT 1
  )
  SELECT ev.ocorrido_em, ev.fase, ev.descricao
  FROM public.eventos_rastreio ev
  JOIN envio_vigente v ON ev.envio_id = v.id
  ORDER BY ev.ocorrido_em ASC
  LIMIT 200;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_public_tracking_events(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_tracking_events(text) TO anon;
GRANT EXECUTE ON FUNCTION public.get_public_tracking_events(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_tracking_events(text) TO service_role;

COMMENT ON FUNCTION public.get_public_tracking_events(text) IS
  'Etapa 088: trilha normalizada (instante, fase, descricao) do envio vigente de uma entrega, para o rastreio publico. So texto de evento — sem raw, sem ids, sem dado de cliente.';
