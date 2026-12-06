-- `entregas.link_rastreamento` existe desde a criacao da tabela (migration
-- 20251215123841) e nenhuma tela escrevia ou lia a coluna: o link de rastreio
-- do site da transportadora nao tinha onde ser guardado e o cliente final
-- recebia so o link interno. A tela de rastreio publico le o RPC
-- `get_public_tracking`, que nao devolvia a coluna — por isso a mudanca de
-- assinatura aqui (RETURNS TABLE ganha `link_rastreamento`), que exige
-- DROP + CREATE: CREATE OR REPLACE nao altera tipo de retorno.
--
-- Os grants sao recriados identicos ao estado medido no catalogo antes do DROP
-- (`proacl` = postgres, authenticated, service_role, anon), e PUBLIC continua
-- sem EXECUTE.
--
-- SECURITY DEFINER justificado: o rastreio publico e consultado pelo role
-- `anon`, que nao tem (e nao deve ter) SELECT em `entregas` nem `clientes`.
-- A funcao devolve apenas as colunas do acompanhamento de UMA entrega achada
-- pelo codigo informado, sem dado financeiro nem contato, e mantem
-- `search_path = public`. Comportamento identico ao da versao anterior, com
-- uma coluna a mais.

DROP FUNCTION IF EXISTS public.get_public_tracking(text);

CREATE OR REPLACE FUNCTION public.get_public_tracking(p_code text)
 RETURNS TABLE(
   numero_entrega text,
   status entrega_status,
   codigo_rastreamento text,
   nf_remessa text,
   previsao_entrega timestamp with time zone,
   data_despacho timestamp with time zone,
   data_entrega_efetiva timestamp with time zone,
   recebedor text,
   created_at timestamp with time zone,
   updated_at timestamp with time zone,
   endereco_entrega text,
   comprovante_entrega_url text,
   cliente_razao_social text,
   link_rastreamento text
 )
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    e.numero_entrega,
    e.status,
    e.codigo_rastreamento,
    e.nf_remessa,
    e.previsao_entrega,
    e.data_despacho,
    e.data_entrega_efetiva,
    e.recebedor,
    e.created_at,
    e.updated_at,
    e.endereco_entrega,
    e.comprovante_entrega_url,
    c.razao_social as cliente_razao_social,
    e.link_rastreamento
  FROM public.entregas e
  LEFT JOIN public.clientes c ON e.cliente_id = c.id
  WHERE (e.codigo_rastreamento = p_code OR e.nf_remessa = p_code OR e.numero_entrega = p_code)
    AND e.deleted_at IS NULL
  ORDER BY e.updated_at DESC NULLS LAST, e.created_at DESC
  LIMIT 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_public_tracking(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_tracking(text) TO anon;
GRANT EXECUTE ON FUNCTION public.get_public_tracking(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_tracking(text) TO service_role;

COMMENT ON FUNCTION public.get_public_tracking(text) IS
  'Rastreio publico de uma entrega por codigo/NF/numero. Inclui link_rastreamento (site da transportadora) desde 2026-12-06.';
