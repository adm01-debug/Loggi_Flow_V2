-- Desfazer da E699: ocorrencia volta a ser registro sem ciclo de trabalho.
--
-- E9225: transacao unica. Sem ela um RAISE a meio caminho derrubava so o bloco e os
-- DROP seguintes seguiam. Quem roda: psql -v ON_ERROR_STOP=1 --single-transaction.
-- E9227: o desfazer nunca reabre brecha. Aqui ele nao devolve policy nenhuma ao anon
-- e nao devolve DELETE nem TRUNCATE a ninguem.
-- Regra do dono: nao derruba coluna com dado. Se ja existe ocorrencia com prazo,
-- encerramento ou aviso, a coluna e a prova de quem cuidou -- recusa.

BEGIN;

DO $guarda$
DECLARE
  v_com_dado boolean;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'ocorrencias'
                AND column_name = 'prazo_em') THEN
    EXECUTE $q$
      SELECT EXISTS (
        SELECT 1 FROM public.ocorrencias
         WHERE prazo_em IS NOT NULL
            OR encerrada_em IS NOT NULL
            OR encerrada_por IS NOT NULL
            OR aberta_por IS NOT NULL
            OR notificado_em IS NOT NULL
            OR avisos > 0
      )
    $q$ INTO v_com_dado;

    IF v_com_dado THEN
      RAISE EXCEPTION 'desfazer_recusado: ha ocorrencia trabalhada (prazo, encerramento ou aviso) gravada'
        USING ERRCODE = '55000',
              HINT = 'Essas colunas sao a prova de quem cuidou da ocorrencia; apagar aqui apaga o historico.';
    END IF;
  END IF;
END;
$guarda$;

-- A policy do ciclo sai; a leitura de ocorrencia volta a ser a de antes (a de
-- autenticado, que esta em outra migration e nao e reaberta aqui para o anon).
DROP POLICY IF EXISTS "Logistica ve as ocorrencias" ON public.ocorrencias;

DROP FUNCTION IF EXISTS public.ocorrencia_cobrar_prazo(integer);
DROP FUNCTION IF EXISTS public.ocorrencias_prazo_vencido();
DROP FUNCTION IF EXISTS public.ocorrencia_encerrar(uuid, text);
DROP FUNCTION IF EXISTS public.ocorrencia_abrir_tarefa(uuid, uuid, integer);
DROP FUNCTION IF EXISTS public.pode_operar_ocorrencia(uuid);

DROP INDEX IF EXISTS public.idx_ocorrencias_entrega_aberta;
DROP INDEX IF EXISTS public.idx_ocorrencias_prazo_aberto;

ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS avisos;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS notificado_em;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS encerrada_por;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS encerrada_em;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS aberta_por;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS prazo_em;

DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'e699-ocorrencia-cobra-prazo') THEN
    PERFORM cron.unschedule('e699-ocorrencia-cobra-prazo');
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'E699 desfazer: cron nao encontrado: %', sqlerrm;
END;
$cron$;

COMMIT;
