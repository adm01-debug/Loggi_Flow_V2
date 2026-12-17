-- Rollback de 20261217030000_admin_vincula_perfil_a_organizacao.sql
--
-- Tira a policy de UPDATE para administrador em `profiles`. Depois disto, so o
-- dono da linha atualiza o proprio perfil ("Users can update their own
-- profile"), que era o estado medido em 2026-12-17.
--
-- Efeito colateral de reverter: volta a nao haver caminho pela aplicacao para
-- vincular um perfil a uma organizacao, e usuario sem `organization_id` segue
-- sem conseguir lancar frete interno.
--
-- Nao altera nenhuma linha.

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
