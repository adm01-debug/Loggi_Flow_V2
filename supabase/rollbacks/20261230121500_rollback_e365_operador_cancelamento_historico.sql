-- Rollback E365: devolve as policies que existiam antes e remove o historico.
--
-- Corrigido na conferencia da #1516: a versao anterior devolvia
-- "Authenticated users can {insert,update,delete}" com USING (true) em entregas e
-- coletas. Isso NAO era o estado de antes: 20260314203713_95f85fe5 ja tinha trocado
-- esses DELETE por "Admins can delete ...", e nao havia insert/update aberto para
-- authenticated. O desfazer reabria escrita que ninguem tinha. Agora devolve as
-- policies originais, com o conteudo real de antes desta migration.
--
-- Tambem devolve a policy de insert de fretes_internos (a versao anterior a esquecia,
-- e o banco ficava sem insert nenhum nessa tabela).

-- E9225: transacao unica. Sem ela um RAISE a meio caminho derrubava so o bloco e os
-- DROP seguintes seguiam.
BEGIN;

-- Nao derruba coluna com dado (regra do dono): se alguem ja cancelou com motivo, a
-- coluna e a prova do porque.
do $guarda$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'entregas'
                and column_name = 'motivo_cancelamento')
     and exists (select 1 from public.entregas
                  where nullif(btrim(motivo_cancelamento), '') is not null) then
    raise exception 'desfazer_recusado: ha entrega cancelada com motivo gravado'
      using errcode = '55000',
            hint = 'O motivo e a prova do cancelamento; apagar aqui apaga o historico.';
  end if;
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'coletas'
                and column_name = 'motivo_cancelamento')
     and exists (select 1 from public.coletas
                  where nullif(btrim(motivo_cancelamento), '') is not null) then
    raise exception 'desfazer_recusado: ha coleta cancelada com motivo gravado'
      using errcode = '55000',
            hint = 'O motivo e a prova do cancelamento; apagar aqui apaga o historico.';
  end if;
end;
$guarda$;

DROP TRIGGER IF EXISTS tr_coletas_status_audit ON public.coletas;
DROP TRIGGER IF EXISTS tr_entregas_status_audit ON public.entregas;
DROP FUNCTION IF EXISTS public.registrar_mudanca_status();

ALTER TABLE public.entregas DROP COLUMN IF EXISTS motivo_cancelamento;
ALTER TABLE public.coletas DROP COLUMN IF EXISTS motivo_cancelamento;

-- entregas: volta so o que existia
DROP POLICY IF EXISTS "Operadores criam entregas" ON public.entregas;
DROP POLICY IF EXISTS "Operadores atualizam entregas" ON public.entregas;
DROP POLICY IF EXISTS "Somente admin exclui entregas" ON public.entregas;
CREATE POLICY "Admins can delete entregas" ON public.entregas FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- coletas: volta so o que existia
DROP POLICY IF EXISTS "Operadores criam coletas" ON public.coletas;
DROP POLICY IF EXISTS "Operadores atualizam coletas" ON public.coletas;
DROP POLICY IF EXISTS "Somente admin exclui coletas" ON public.coletas;
CREATE POLICY "Admins can delete coletas" ON public.coletas FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- fretes_internos: volta o insert original (20260831120200_policy_parity_with_origin.sql:20-21)
DROP POLICY IF EXISTS "Somente admin cria fretes internos" ON public.fretes_internos;
DROP POLICY IF EXISTS "Somente admin atualiza fretes internos" ON public.fretes_internos;
CREATE POLICY "Authenticated users can insert fretes_internos" ON public.fretes_internos
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

-- ocorrencias: volta o que existia
DROP POLICY IF EXISTS "Somente admin cria ocorrencias" ON public.ocorrencias;
DROP POLICY IF EXISTS "Somente admin atualiza ocorrencias" ON public.ocorrencias;
DROP POLICY IF EXISTS "Somente admin exclui ocorrencias" ON public.ocorrencias;
CREATE POLICY "Authenticated users can insert ocorrencias" ON public.ocorrencias
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Authenticated users can update ocorrencias" ON public.ocorrencias
  FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Admins can delete ocorrencias" ON public.ocorrencias FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- A funcao sai DEPOIS das policies que a usam: "cannot drop function because
-- other objects depend on it" fazia o desfazer parar no meio e deixar a
-- migration de pe pela metade.
DROP POLICY IF EXISTS "Operadores criam ocorrencias" ON public.ocorrencias;
DROP POLICY IF EXISTS "Operadores atualizam ocorrencias" ON public.ocorrencias;
DROP POLICY IF EXISTS "Operadores criam fretes internos" ON public.fretes_internos;
DROP POLICY IF EXISTS "Operadores atualizam fretes internos" ON public.fretes_internos;
DROP FUNCTION IF EXISTS public.pode_operar_logistica(uuid);

-- Devolve o privilegio de tabela que a migration tirou, senao o desfazer fica
-- com as policies de DELETE de volta mas sem GRANT (DELETE sempre negado).
-- E9227: o desfazer nunca reabre brecha -- so o usuario LOGADO recupera o DELETE;
-- o visitante (anon) nao, e TRUNCATE nao volta para ninguem (truncate nao passa
-- por RLS nem por policy: devolve-lo seria pior do que o estado original).
GRANT DELETE ON public.entregas TO authenticated;
GRANT DELETE ON public.coletas TO authenticated;
REVOKE DELETE, TRUNCATE ON public.entregas FROM anon;
REVOKE DELETE, TRUNCATE ON public.coletas FROM anon;
DO $$
BEGIN
  IF to_regclass('public.ocorrencias') IS NOT NULL THEN
    EXECUTE 'GRANT DELETE ON public.ocorrencias TO authenticated';
    EXECUTE 'REVOKE DELETE, TRUNCATE ON public.ocorrencias FROM anon';
  END IF;
END;
$$;

COMMIT;
