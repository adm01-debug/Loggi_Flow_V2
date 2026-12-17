-- Reverte 20261207214000 (etapa 017): remove protocolo, validade e payload das cotacoes.
-- Atencao: apaga o protocolo que permite gerar a coleta da cotacao.
-- Policies nao sao tocadas: esta migration nao as alterou.
DROP TRIGGER IF EXISTS cotacoes_frete_updated_at ON public.cotacoes_frete;
DROP INDEX IF EXISTS public.cotacoes_frete_protocolo_unico;
DROP INDEX IF EXISTS public.cotacoes_frete_entrega_idx;
DROP INDEX IF EXISTS public.cotacoes_frete_status_idx;
ALTER TABLE public.cotacoes_frete
  DROP COLUMN IF EXISTS protocolo,
  DROP COLUMN IF EXISTS validade_em,
  DROP COLUMN IF EXISTS cubado,
  DROP COLUMN IF EXISTS distancia_km,
  DROP COLUMN IF EXISTS prazo_pf_dias,
  DROP COLUMN IF EXISTS prazo_pj_dias,
  DROP COLUMN IF EXISTS unidade_origem,
  DROP COLUMN IF EXISTS unidade_destino,
  DROP COLUMN IF EXISTS status,
  DROP COLUMN IF EXISTS origem,
  DROP COLUMN IF EXISTS payload,
  DROP COLUMN IF EXISTS resposta,
  DROP COLUMN IF EXISTS deleted_at,
  DROP COLUMN IF EXISTS updated_at;
DROP TYPE IF EXISTS public.cotacao_status;
DROP TYPE IF EXISTS public.cotacao_origem;
