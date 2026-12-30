-- Desfaz 20261230120000_coluna_cifrada_fora_da_api.sql
--
-- Devolve o GRANT de tabela a anon/authenticated (o estado de antes, em que
-- `select("*")` tambem trazia as credenciais). Use so para reverter em emergencia:
-- isso reabre a leitura de `credentials` e `credentials_cifradas` para qualquer
-- conta logada.

GRANT SELECT ON public.transportadoras TO anon, authenticated;

REVOKE SELECT (credentials), SELECT (credentials_cifradas)
  ON public.transportadoras FROM anon, authenticated;

COMMENT ON TABLE public.transportadoras IS NULL;