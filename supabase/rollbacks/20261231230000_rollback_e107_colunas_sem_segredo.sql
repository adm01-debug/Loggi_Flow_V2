-- Desfazer de 20261231230000_e107_colunas_sem_segredo.sql
--
-- Volta ao estado da 20261229200000: nenhum SELECT na tabela para authenticated.
-- Nao devolve a credencial ao usuario comum (E9227: desfazer nunca reabre brecha).
-- Se algum dia for preciso ler a tabela inteira de novo, o caminho e a policy da
-- 20261229200000, com decisao do dono — nao este desfazer.
BEGIN;

REVOKE SELECT ON public.transportadoras FROM authenticated;

COMMENT ON TABLE public.transportadoras IS
  'E107: credencial fora do alcance da API. Leitura pelo app somente por transportadoras_publicas.';

NOTIFY pgrst, 'reload schema';

COMMIT;