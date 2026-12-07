-- Reverte 20261207023000: remove índice e colunas de entrega do prêmio.
-- Atenção: apaga as observações e o autor das entregas já registradas.
DROP INDEX IF EXISTS public.idx_reward_purchases_pendentes_entrega;
ALTER TABLE public.reward_purchases
  DROP COLUMN IF EXISTS delivery_note,
  DROP COLUMN IF EXISTS delivered_by;
