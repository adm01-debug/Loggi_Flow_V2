-- Reverte 20261206064000: notificacoes_custo volta a nao ter policy de UPDATE.
-- Consequencia esperada: marcar notificacao como lida passa a afetar zero
-- linhas (RLS ligado, nenhuma policy de UPDATE), e os botoes da tela de
-- Alertas de Custo deixam de ter efeito.
DROP POLICY IF EXISTS "Admins can update notificacoes_custo" ON public.notificacoes_custo;
