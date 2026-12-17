-- Reverte 20261207224000 (etapa 023): remove o registro de avisos enviados.
-- Atencao: apaga a prova de quem foi avisado, quando e por qual canal.
DROP TABLE IF EXISTS public.notificacoes_envio CASCADE;
DROP TYPE IF EXISTS public.notificacao_status;
DROP TYPE IF EXISTS public.notificacao_canal;
