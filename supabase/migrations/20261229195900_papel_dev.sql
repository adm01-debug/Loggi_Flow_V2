-- E107 - o papel "dev" precisa existir ANTES de ser usado.
--
-- CAUSA DO TRAVAMENTO: o valor 'dev' era criado dentro de um bloco DO na propria
-- 20261229200000, e essa migration ja o consome mais abaixo. O Postgres recusa
-- "unsafe use of new value dev of enum app_role" quando ADD VALUE e uso caem na
-- mesma transacao. O aplicar-migration.yml roda cada arquivo numa transacao so,
-- entao a 20261229200000 parava inteira (execucao 52950260335), sem deixar nada
-- pela metade.
--
-- CORRECAO: o valor sai para arquivo proprio, aplicado sozinho e antes. Assim a
-- 20261229200000 roda numa transacao em que 'dev' ja existia.
--
-- Esta migration e idempotente: ADD VALUE IF NOT EXISTS nao repete o valor e nao
-- falha quando ele ja existe (producao pode ja ter 'dev' por outro caminho).

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'dev';