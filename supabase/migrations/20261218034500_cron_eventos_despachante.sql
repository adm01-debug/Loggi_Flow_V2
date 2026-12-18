-- Cron do `eventos-despachante`: a última perna que faltava no barramento de
-- eventos (kit promo-tarefas).
--
-- PROBLEMA MEDIDO (2026-12-18, no banco oficial `jvfhclubfpxrtrrazrgr`):
--
--   1. `supabase/functions/eventos-despachante/index.ts:2` documenta
--      "Chamada pelo cron (pg_cron + pg_net) a cada minuto com `x-cron-secret`"
--      — e esse job **nunca foi criado**: `SELECT jobname FROM cron.job`
--      devolve 39 jobs, nenhum citando `eventos-despachante`.
--   2. Os 7 gatilhos publicadores ESTÃO vivos e habilitados
--      (`tr_eventos_loggi_coleta`, `..._coleta_toque`, `..._entrega`,
--      `..._entrega_toque`, `..._despacho`, `..._frete_final`, `..._vinculo`),
--      então o lado de produção do barramento já funciona.
--   3. Mas `evento_destinos` tem 0 linhas, e `eventos_publicar` sai sem gravar
--      na outbox quando não há destino ativo (registra `sem_destino` em
--      `evento_publicacao_falha`). Por isso `outbox` e `outbox_entregas` estão
--      zeradas: não há evento represado — o barramento está inerte, não quebrado.
--
-- O QUE ENTRA: só o agendamento. Nenhuma tabela, coluna, função ou política é
-- criada ou alterada.
--
-- POR QUE É SEGURO APLICAR ANTES DE CONFIGURAR O BARRAMENTO: o comando só faz a
-- chamada HTTP quando as duas condições que a tornam útil são verdadeiras —
-- existe destino ativo e existe o segredo no Vault. Sem isso o job roda, não
-- encontra o que entregar e não gasta uma requisição sequer. Assim não é
-- preciso uma segunda migration no dia em que o primeiro destino for
-- cadastrado: o barramento passa a andar sozinho.
--
-- FALTA O DONO FAZER (não dá para fazer daqui, e não deve):
--   a) `supabase secrets set PROMO_EVENTOS_CRON_SECRET=$(openssl rand -hex 32)`
--      — hoje a function responde `500 {"erro":"sem_segredo"}` a qualquer
--      chamada (verificado por invocação real em 2026-12-18);
--   b) gravar o MESMO valor no Vault com o nome `promo_eventos_cron_secret`,
--      que é de onde este job lê o header (o Vault é o único lugar de onde o
--      pg_cron consegue ler segredo; nunca escreva o valor na migration);
--   c) cadastrar ao menos um destino em `evento_destinos` (nome, URL, tipos
--      assinados e `segredo_env`) — é decisão de negócio: define qual sistema
--      recebe coleta.realizada, entrega.realizada e os demais fatos.
--
-- Cadência `* * * * *` como o próprio código da function documenta. O tamanho
-- do lote é limitado por `eventos_reservar_lote`, não pela frequência.
--
-- IDEMPOTENTE: se o job já existir, é desagendado e reagendado.
--
-- Rollback: supabase/rollbacks/20261218034500_rollback_cron_eventos_despachante.sql

DO $$
DECLARE
  _comando text;
BEGIN
  _comando := $cron$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='project_url') || '/functions/v1/eventos-despachante',
    headers := json_build_object('Content-Type','application/json','apikey',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'),'Authorization','Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='anon_key'),'x-cron-secret',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='promo_eventos_cron_secret'))::jsonb,
    body := '{}'::jsonb
  )
  WHERE EXISTS (SELECT 1 FROM public.evento_destinos d WHERE d.ativo)
    AND EXISTS (SELECT 1 FROM vault.decrypted_secrets s WHERE s.name = 'promo_eventos_cron_secret');
$cron$;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'eventos-despachante-1m') THEN
    PERFORM cron.unschedule('eventos-despachante-1m');
  END IF;
  PERFORM cron.schedule('eventos-despachante-1m', '* * * * *', _comando);
END $$;
