-- Rollback de supabase/migrations/20261202200000_purchase_reward_por_auth_uid.sql
--
-- Remove apenas a sobrecarga sem parametro de usuario. A versao
-- purchase_reward(uuid, uuid) nao e tocada: ela nunca foi alterada pela
-- migration e segue com EXECUTE para service_role.
--
-- EFEITO: o resgate na Loja de Recompensas volta a falhar por falta de
-- permissao (ficha docs/pendencias/08-04-loja-recompensas.md). A tela trata
-- esse erro com mensagem honesta, sem tela branca.

DROP FUNCTION IF EXISTS public.purchase_reward(uuid);
