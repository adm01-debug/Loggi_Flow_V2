-- Ficha E107 / laudo do Sentinela na #1505: a chave cifrada nao pode sair pela API.
--
-- CAUSA (provada em Postgres 17 descartavel): a migration 20261215190000 tentou
-- fechar o segredo com
--   REVOKE SELECT (credentials) ON public.transportadoras FROM anon, authenticated;
-- No Postgres, REVOKE de COLUNA nao tira nada quando o GRANT e de TABELA: a
-- tabela inteira continua liberada e `select("*")` segue devolvendo a coluna.
-- E `src/pages/Transportadoras.tsx:208` le com `select("*")`. Resultado: qualquer
-- conta logada (inclusive `user` recem-cadastrado) recebia o BYTEA da credencial
-- em /transportadoras — as duas colunas, `credentials` e `credentials_cifradas`.
--
-- CORRECAO (a que funciona): tira o SELECT de TABELA de anon/authenticated e
-- concede SELECT COLUNA A COLUNA, sem as duas colunas de credencial. Com grant
-- de coluna, `select("*")` passa a ser recusado pelo Postgres ("permission denied
-- for table transportadoras") e quem pede as colunas certas continua lendo.
-- O front de lista passa a nomear as colunas (mesma PR).
--
-- Quem precisa do segredo continua pela RPC `transportadora_credenciais_*`
-- (roda com privilegio do dono, exige admin). `service_role` nao e afetado: as edges seguem
-- lendo a tabela inteira.

DO $$
DECLARE
  v_colunas text;
BEGIN
  -- Toda coluna que NAO e credencial, exceto as de privilegio de sistema (nenhuma
  -- aqui) e a lista de segredo.
  SELECT string_agg(format('%I', attname), ', ' ORDER BY attnum)
    INTO v_colunas
    FROM pg_attribute
   WHERE attrelid = 'public.transportadoras'::regclass
     AND attnum > 0
     AND NOT attisdropped
     AND attname NOT IN ('credentials', 'credentials_cifradas');

  IF v_colunas IS NULL THEN
    RAISE EXCEPTION 'transportadoras sem colunas legiveis: nada a conceder';
  END IF;

  REVOKE SELECT ON public.transportadoras FROM anon, authenticated;
  EXECUTE format('GRANT SELECT (%s) ON public.transportadoras TO authenticated', v_colunas);
  -- anon nao le a tabela de cadastro: nenhum grant. (Ja era assim por RLS, agora
  -- tambem por privilegio.)
END;
$$;

COMMENT ON TABLE public.transportadoras IS
  'Cadastro de transportadoras. anon/authenticated tem SELECT COLUNA A COLUNA: as colunas credentials e credentials_cifradas ficam fora (segredo, so pela RPC transportadora_credenciais_*).';