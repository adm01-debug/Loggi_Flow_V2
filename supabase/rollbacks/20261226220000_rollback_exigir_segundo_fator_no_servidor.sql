-- Desliga a cobranca de 2FA no banco (API, tempo real e arquivos). As edge functions cobram
-- no codigo: para desligar tambem nelas, reverta o commit e publique de novo.
--
-- O porteiro vira no-op ANTES de sair da configuracao e NAO e dropado: se a funcao sumisse
-- enquanto o PostgREST ainda a referencia, toda requisicao da API falharia.

CREATE OR REPLACE FUNCTION public.fn_porteiro_segundo_fator()
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN;
END;
$$;

ALTER ROLE authenticator RESET pgrst.db_pre_request;

DO $$
DECLARE
  p record;
BEGIN
  FOR p IN SELECT schemaname, tablename FROM pg_policies WHERE policyname = 'Segundo fator obrigatorio'
  LOOP
    EXECUTE format('DROP POLICY "Segundo fator obrigatorio" ON %I.%I', p.schemaname, p.tablename);
  END LOOP;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_listar_segundo_fator();

NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';
