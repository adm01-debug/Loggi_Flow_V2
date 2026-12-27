-- Resgate de premio passa a ser gravado somente por public.purchase_reward, que
-- debita as moedas e baixa o estoque. A funcao roda com os direitos do dono
-- (postgres) e nao depende da policy nem do GRANT removidos aqui.

DROP POLICY IF EXISTS "Usuários podem criar compras" ON public.reward_purchases;

REVOKE INSERT ON public.reward_purchases FROM authenticated, anon;
