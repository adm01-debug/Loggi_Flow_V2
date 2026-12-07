-- Entrega do prêmio: a loja vende (purchase_reward grava status 'purchased'), mas nada registrava
-- quem entregou nem a observação. Fluxo: purchased/pending -> delivered (redeemed_at = data da entrega).
-- Sem DDL de policy: "Admins podem atualizar compras" (UPDATE, has_role admin) e
-- "Admins podem ver todas compras" (SELECT) já existem no banco vivo (conferido em 2026-12-07).
-- Esta migration nao cria funcao nem view: so colunas, comentarios e trigger.

ALTER TABLE public.reward_purchases
  ADD COLUMN IF NOT EXISTS delivered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delivery_note text;

COMMENT ON COLUMN public.reward_purchases.delivered_by IS
  'Admin que marcou o prêmio como entregue (preenchido junto com status = delivered e redeemed_at).';
COMMENT ON COLUMN public.reward_purchases.delivery_note IS
  'Observação do gestor na entrega do prêmio (opcional).';

-- Fila de pendentes do gestor: só as linhas ainda não entregues.
CREATE INDEX IF NOT EXISTS idx_reward_purchases_pendentes_entrega
  ON public.reward_purchases (created_at DESC)
  WHERE status IN ('purchased', 'pending');
