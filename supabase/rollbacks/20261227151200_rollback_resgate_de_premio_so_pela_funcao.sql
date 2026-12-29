-- Devolve o INSERT direto em reward_purchases (resgate sem debito de moedas volta a ser possivel).

GRANT INSERT ON public.reward_purchases TO authenticated;

CREATE POLICY "Usuários podem criar compras" ON public.reward_purchases
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
