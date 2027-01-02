-- SECURITY DEFINER justificado: a consulta publica roda como anon e precisa ler
-- public.feature_flags, que tem RLS fechada para anon; a funcao devolve apenas um booleano.
CREATE OR REPLACE FUNCTION public.is_public_tracking_enabled()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (SELECT f.is_enabled FROM public.feature_flags f WHERE f.key = 'public_tracking_enabled' LIMIT 1),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.is_public_tracking_enabled() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_tracking_enabled() TO anon;
GRANT EXECUTE ON FUNCTION public.is_public_tracking_enabled() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_public_tracking_enabled() TO service_role;

COMMENT ON FUNCTION public.is_public_tracking_enabled() IS
  'Diz se a consulta publica de rastreio esta ligada (feature_flags.public_tracking_enabled). Flag ausente = desligada.';

-- SECURITY DEFINER justificado: mantem o padrao do ADR 0014 para a consulta publica de rastreio,
-- que precisa ler entregas/clientes sem sessao; agora respeita a flag public_tracking_enabled.
CREATE OR REPLACE FUNCTION public.get_public_tracking(p_code text)
RETURNS TABLE(numero_entrega text, status entrega_status, codigo_rastreamento text, nf_remessa text, previsao_entrega timestamp with time zone, data_despacho timestamp with time zone, data_entrega_efetiva timestamp with time zone, recebedor text, created_at timestamp with time zone, updated_at timestamp with time zone, endereco_entrega text, comprovante_entrega_url text, cliente_razao_social text, link_rastreamento text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_public_tracking_enabled() THEN
    RETURN;
  END IF;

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
