-- Rollback de 20261227160100_cadastro_origens_e_caixas.sql (E137 e E138).
--
-- APAGA o cadastro de origens e de caixas. A tela volta sozinha ao cadastro do
-- navegador para as origens e deixa de oferecer caixas. O historico de cada linha
-- continua em `audit_logs` (gatilho `audit_log_trigger`), que nao e tocado.
-- Quem precisar da lista atual deve exportar antes.

DROP TABLE IF EXISTS public.origens_despacho;
DROP TABLE IF EXISTS public.caixas_padrao;

NOTIFY pgrst, 'reload schema';
