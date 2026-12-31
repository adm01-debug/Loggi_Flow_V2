-- DESFAZER da 20261229195900_papel_dev.sql
--
-- VALOR DE ENUM NAO SE REMOVE. O Postgres nao tem ALTER TYPE ... DROP VALUE:
-- apagar um rotulo exige recriar o tipo inteiro, e isso reescreve toda coluna que
-- o usa e quebra dependencia (indices, funcoes, defaults). Nao ha caminho seguro
-- e nao ha como "voltar ao original" sem parar o banco.
--
-- Portanto este desfazer NAO mexe no tipo. Ele so confere o que ficou e avisa.
--
-- O que fica depois de desfazer: o rotulo 'dev' continua existindo em
-- public.app_role. Isso e inofensivo por si: nenhum usuario ganha o papel sem um
-- INSERT em user_roles, e quem autoriza credencial confere o papel a cada
-- chamada. Para realmente tirar o papel de alguem, apague a linha em user_roles -
-- o rotulo pode continuar no tipo sem dar acesso a ninguem.
--
-- Uso:
--   psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>

BEGIN;

DO $desfazer$
DECLARE
  v_tem_dev   boolean;
  v_usuarios  integer;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'app_role' AND e.enumlabel = 'dev'
  ) INTO v_tem_dev;

  IF NOT v_tem_dev THEN
    RAISE NOTICE 'nada a desfazer: o papel dev nao existe em public.app_role';
    RETURN;
  END IF;

  SELECT count(*) INTO v_usuarios
  FROM public.user_roles
  WHERE role::text = 'dev';

  RAISE NOTICE 'o rotulo dev fica em public.app_role (valor de enum nao se remove); usuarios com o papel: %', v_usuarios;

  IF v_usuarios > 0 THEN
    RAISE NOTICE 'ATENCAO: % usuario(s) ainda tem o papel dev. Para revogar, apague as linhas de user_roles com role dev.', v_usuarios;
  END IF;
END;
$desfazer$;

COMMIT;