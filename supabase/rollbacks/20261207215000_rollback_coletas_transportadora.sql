-- Reverte 20261207215000 (etapa 018): remove vinculo da coleta e a trilha de eventos.
-- Atencao: apaga reagendamento, cancelamento e ocorrencia ja registrados.
DROP TABLE IF EXISTS public.coletas_eventos CASCADE;
DROP INDEX IF EXISTS public.coletas_id_transportadora_unico;
DROP INDEX IF EXISTS public.coletas_protocolo_cotacao_idx;
ALTER TABLE public.coletas
  DROP COLUMN IF EXISTS protocolo_cotacao,
  DROP COLUMN IF EXISTS id_coleta_transportadora,
  DROP COLUMN IF EXISTS janela_inicio,
  DROP COLUMN IF EXISTS janela_fim,
  DROP COLUMN IF EXISTS motorista_nome,
  DROP COLUMN IF EXISTS motorista_telefone,
  DROP COLUMN IF EXISTS veiculo_placa,
  DROP COLUMN IF EXISTS payload;
