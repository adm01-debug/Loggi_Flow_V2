-- =============================================================================
-- Etapa 045 - Cotacao vencida nao usada vira `expirada`
-- =============================================================================
-- `cotacoes_frete.validade_em` existe desde a migration 20261207214000 e nada
-- o lia: a cotacao vencida continuava com status 'gerada' para sempre e o
-- operador seguia usando um valor que a transportadora nao honra mais. Nao ha
-- como recotar automaticamente no banco (a cotacao exige chamada a API da
-- transportadora), entao o cron fecha o ciclo marcando a cotacao como
-- 'expirada' - a tela mostra "vencida" e oferece recotar com os mesmos dados.
--
-- A cotacao ja convertida em coleta ('convertida_coleta') nao e tocada: o
-- valor dela virou frete contratado.
-- =============================================================================

-- SECURITY DEFINER justificado: roda no cron `rte-cotacoes-vencidas`, que
-- executa como postgres; sem definer a funcao nao conseguiria atualizar
-- `cotacoes_frete` (RLS de escrita e admin-only).
CREATE OR REPLACE FUNCTION public.marca_cotacoes_vencidas()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  afetadas integer;
BEGIN
  UPDATE public.cotacoes_frete
     SET status = 'expirada'
   WHERE deleted_at IS NULL
     AND status = 'gerada'
     AND validade_em IS NOT NULL
     AND validade_em < now();

  GET DIAGNOSTICS afetadas = ROW_COUNT;
  RETURN afetadas;
END;
$$;

COMMENT ON FUNCTION public.marca_cotacoes_vencidas() IS
  'Marca como expirada a cotacao gerada que venceu sem virar coleta (etapa 045).';

REVOKE ALL ON FUNCTION public.marca_cotacoes_vencidas() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marca_cotacoes_vencidas() TO service_role;

-- 04:40 UTC: depois do purge de saude (03:20) e do rollup de SLO (00:20).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname='pg_cron') THEN
    PERFORM cron.unschedule('rte-cotacoes-vencidas')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='rte-cotacoes-vencidas');
    PERFORM cron.schedule(
      'rte-cotacoes-vencidas',
      '40 4 * * *',
      $c$ SELECT public.marca_cotacoes_vencidas(); $c$
    );
  END IF;
END $$;