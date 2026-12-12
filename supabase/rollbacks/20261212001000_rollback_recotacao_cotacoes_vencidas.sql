-- Reverte 20261212001000: remove o cron rte-cotacoes-vencidas e a funcao
-- public.marca_cotacoes_vencidas() (etapa 045).
--
-- Atencao: as cotacoes que o cron ja marcou como 'expirada' continuam
-- expiradas. Voltar o status exigiria saber qual era o estado anterior de cada
-- linha; a tela oferece recotar, entao o efeito e visivel e reversivel pelo
-- operador.

SELECT cron.unschedule('rte-cotacoes-vencidas')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'rte-cotacoes-vencidas');

DROP FUNCTION IF EXISTS public.marca_cotacoes_vencidas();
