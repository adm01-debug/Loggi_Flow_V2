-- Desfazer de 20270101030000_cifra_credenciais_preserva_claro.sql
--
-- A migração apenas acrescenta uma função e NÃO altera dado nenhum: só altera
-- linhas quem chamar a função de propósito. Portanto o desfazer é remover a
-- função e, se algo já foi gravado, devolver credentials_cifradas ao estado
-- anterior apagando as linhas que têm cópia em claro (a coluna em claro é a
-- fonte da verdade e nunca foi tocada).
--
-- Nada é apagado de credentials: ela é a cópia de segurança deste passo.

BEGIN;

DROP FUNCTION IF EXISTS public.transportadora_credenciais_cifrar_preservando_claro();

COMMIT;
