-- Etapa 129 do plano de contratos: a tela de Clientes baixava 1000 clientes e
-- 2000 entregas para calcular, no navegador, quantas entregas cada cliente tem
-- e quantas estao pendentes. Com o catalogo grande a conta chegava incompleta
-- (o limit cortava) e o navegador travava. A contagem passa a vir pronta.

CREATE OR REPLACE FUNCTION public.get_clientes_contagem_entregas()
RETURNS TABLE (cliente_id UUID, total_entregas BIGINT, entregas_pendentes BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    e.cliente_id,
    COUNT(*) AS total_entregas,
    COUNT(*) FILTER (
      WHERE e.status IS NULL OR e.status NOT IN ('entregue', 'finalizado')
    ) AS entregas_pendentes
  FROM public.entregas e
  WHERE e.deleted_at IS NULL
    AND e.cliente_id IS NOT NULL
  GROUP BY e.cliente_id;
$$;

GRANT EXECUTE ON FUNCTION public.get_clientes_contagem_entregas() TO authenticated, service_role;
