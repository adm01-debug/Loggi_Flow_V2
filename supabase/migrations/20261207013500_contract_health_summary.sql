-- SECURITY DEFINER justificado: a RPC agrega contract_test_logs, que so admin le por RLS; a funcao exige has_role(admin) na entrada e fixa search_path, mesmo padrao de get_unused_indexes.
-- Resumo por integracao da validacao de contrato, para o painel "Saude dos
-- contratos de integracao" em /gestao-webhooks.
--
-- Por que RPC e nao SELECT direto: o painel precisa de agregacao (total,
-- invalidos, latencia media, ultimo erro) por `entity_name`, e o PostgREST nao
-- faz GROUP BY. Mesmo padrao dos cards de observabilidade do banco
-- (`public.get_unused_indexes`): plpgsql STABLE SECURITY DEFINER, `search_path`
-- fixo e porta de admin dentro da funcao (docs/adr/0014).
--
-- A coluna `payload` da tabela e legado: desde a etapa 015
-- (`_shared/contract-validator.ts:53-54`) so o `payload_hash` e gravado, e o
-- corpo cru nao entra mais. As linhas antigas que ainda tem `payload` foram
-- escritas pela sonda automatica do proprio repo
-- (`tests/security/integrations-access.spec.ts:141` manda `{"invalid":"__fuzz__"}`
-- para o endpoint de producao): medido em 2026-12-07, as 1512 linhas da tabela
-- tem exatamente essa chave e `payload_hash` nulo. `sonda_legado` separa esse
-- ruido do que seria trafego de transportadora, para o painel nao acusar 1512
-- rejeicoes de cliente que nunca existiram.
--
-- A funcao NAO devolve `payload` nem `payload_hash`. `ultimo_erro` vem de
-- `errors`, que o validador monta como "campo: mensagem"
-- (`_shared/contract-validator.ts:23`) — nome de campo e texto fixo, sem valor
-- do payload.
CREATE OR REPLACE FUNCTION public.contract_health_summary(p_dias integer DEFAULT 90)
RETURNS TABLE(
  integracao text,
  total bigint,
  invalidos bigint,
  sonda_legado bigint,
  latencia_media_ms numeric,
  ultimo_em timestamptz,
  ultimo_erro text
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'access denied: admin role required';
  END IF;

  RETURN QUERY
  SELECT
    l.entity_name::text,
    count(*)::bigint,
    count(*) FILTER (WHERE NOT l.is_valid)::bigint,
    count(*) FILTER (
      WHERE jsonb_typeof(l.payload) = 'object' AND l.payload ? 'invalid'
    )::bigint,
    round(avg(l.latency_ms)::numeric, 1),
    max(l.created_at),
    (
      array_agg(l.errors::text ORDER BY l.created_at DESC)
      FILTER (WHERE NOT l.is_valid AND l.errors IS NOT NULL)
    )[1]::text
  FROM public.contract_test_logs l
  WHERE l.created_at >= now() - make_interval(days => greatest(p_dias, 1))
  GROUP BY l.entity_name
  ORDER BY count(*) FILTER (WHERE NOT l.is_valid) DESC, l.entity_name;
END;
$function$;

REVOKE ALL ON FUNCTION public.contract_health_summary(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contract_health_summary(integer) TO authenticated;
