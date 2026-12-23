-- Descomissionamento do Bitrix24 (decisão do dono, 2026-12-15).
--
-- O código de integração já não existe: nenhuma edge function, nenhum hook e
-- nenhuma tela do repo fala com o Bitrix24 (só restavam as tabelas e o trigger
-- abaixo, herdados da migration 20260522135837). A comunicação interna da
-- Promo acontece pelo Zapp Web V2.
--
-- O que sobrava era risco, não funcionalidade:
--   * `anon` tinha SELECT em bitrix_sync_config e bitrix_sync_logs (qualquer
--     visitante não autenticado lia as duas tabelas);
--   * um trigger em nexus_tactical_logs consultava bitrix_sync_config a cada
--     alerta crítico para, no fim, nunca enviar nada (config sempre vazia).
--
-- Remove os três objetos. Nada é lido por outro objeto do banco.

-- Os triggers precisam sair antes da função e antes da tabela de configuração.
-- `trg_bitrix_sync_config_updated_at` vive na própria bitrix_sync_config e, se
-- ficasse, o DROP TABLE seria recusado por dependência (foi o que travou a
-- aplicação em produção em 2026-12-15: o ledger registrou a migration e as
-- tabelas continuaram de pé).
DROP TRIGGER IF EXISTS on_critical_alert_bitrix_sync ON public.nexus_tactical_logs;
DROP TRIGGER IF EXISTS trg_bitrix_sync_config_updated_at ON public.bitrix_sync_config;
DROP FUNCTION IF EXISTS public.trigger_bitrix_alert_notification();

-- bitrix_sync_logs tem FK para bitrix_sync_config: sai primeiro.
DROP TABLE IF EXISTS public.bitrix_sync_logs;
DROP TABLE IF EXISTS public.bitrix_sync_config;