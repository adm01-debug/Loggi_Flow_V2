-- Reverte 20261207015000.
-- Consequencia esperada: Gerenciamento de Usuarios volta a mostrar so o papel do
-- proprio admin (os demais caem no padrao), e o Ranking/Top 5 de Relatorios voltam a
-- enxergar so a propria linha de user_levels.
DROP POLICY IF EXISTS "User roles: leitura admin" ON public.user_roles;
DROP POLICY IF EXISTS "User levels: leitura da equipe" ON public.user_levels;
