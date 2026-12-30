-- Desfaz 20261230120000_coluna_cifrada_fora_da_api.sql
--
-- Devolve o estado de ANTES da migration: SELECT de TABELA para authenticated
-- (era o que 20261207221000_transportadoras_cadastro_real.sql:79 tinha concedido)
-- e NENHUM SELECT para `anon` (20260628122623_b51246a4...:54 faz REVOKE ALL de anon,
-- e a migration nova nao mudou isso).
--
-- O que NAO volta, de proposito:
--   * o GRANT de tabela para `anon` — nunca existiu em producao. O rollback anterior
--     o dava por engano e abria a leitura de `transportadoras` (cnpj, e-mail e
--     whatsapp) a visitante sem login. Laudo da conferencia na #1514.
--   * `REVOKE SELECT (credentials)` — era o comando que a migration provou inutil
--     (REVOKE de coluna nao tira nada com GRANT de tabela). Repetir aqui so
--     confundiria; o rollback devolve o estado real, nao a intencao.
--
-- Use so para reverter em emergencia: isso reabre a leitura de `credentials` e
-- `credentials_cifradas` para qualquer conta logada.

GRANT SELECT ON public.transportadoras TO authenticated;

COMMENT ON TABLE public.transportadoras IS NULL;
