-- Etapa 130 do plano de contratos: a tela de Fornecedores baixava 1000
-- fornecedores e 2000 coletas para somar no navegador. Passado o limite, o
-- cartao mostrava menos coletas do que existiam. A conta passa a vir pronta.

CREATE OR REPLACE FUNCTION public.get_fornecedores_contagem_coletas()
RETURNS TABLE (
  fornecedor_id UUID,
  total_coletas BIGINT,
  coletas_pendentes BIGINT,
  ultima_coleta TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    c.fornecedor_id,
    COUNT(*) AS total_coletas,
    COUNT(*) FILTER (
      WHERE c.status::text IN ('aguardando_liberacao', 'solicitada', 'em_transito')
    ) AS coletas_pendentes,
    MAX(c.created_at) AS ultima_coleta
  FROM public.coletas c
  WHERE c.deleted_at IS NULL
    AND c.fornecedor_id IS NOT NULL
  GROUP BY c.fornecedor_id;
$$;

GRANT EXECUTE ON FUNCTION public.get_fornecedores_contagem_coletas() TO authenticated, service_role;
