-- Rollback E365 (lacuna da fatura): devolve fatura e itens exatamente ao estado
-- de antes desta migration, sem derrubar coluna com dado e sem ampliar privilegio.

BEGIN;

-- Nao derruba coluna com dado (regra do dono): se alguem ja cancelou fatura com
-- motivo, a coluna e a prova do porque.
do $guarda$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'faturas_transportadora'
                and column_name = 'motivo_cancelamento')
     and exists (select 1 from public.faturas_transportadora
                  where nullif(btrim(motivo_cancelamento), '') is not null) then
    raise exception 'desfazer_recusado: ha fatura cancelada com motivo gravado'
      using errcode = '55000',
            hint = 'O motivo e a prova do cancelamento; apagar aqui apaga o historico.';
  end if;
end;
$guarda$;

DROP TRIGGER IF EXISTS tr_faturas_exige_motivo ON public.faturas_transportadora;
DROP TRIGGER IF EXISTS tr_faturas_status_audit ON public.faturas_transportadora;
DROP FUNCTION IF EXISTS public.exigir_motivo_cancelamento_fatura();
DROP FUNCTION IF EXISTS public.registrar_mudanca_status_fatura();

ALTER TABLE public.faturas_transportadora DROP COLUMN IF EXISTS motivo_cancelamento;

-- Policies: volta o que existia na 20261207220000.
DROP POLICY IF EXISTS "Operadores leem faturas_transportadora" ON public.faturas_transportadora;
DROP POLICY IF EXISTS "Operadores inserem faturas_transportadora" ON public.faturas_transportadora;
DROP POLICY IF EXISTS "Operadores atualizam faturas_transportadora" ON public.faturas_transportadora;
DROP POLICY IF EXISTS "Operadores leem itens_fatura" ON public.itens_fatura;
DROP POLICY IF EXISTS "Operadores inserem itens_fatura" ON public.itens_fatura;
DROP POLICY IF EXISTS "Operadores atualizam itens_fatura" ON public.itens_fatura;

-- Volta o que a 20261207220000 tinha: admin escreve (ALL), inclusive DELETE.
DROP POLICY IF EXISTS "Admins can write faturas_transportadora" ON public.faturas_transportadora;
CREATE POLICY "Admins can write faturas_transportadora"
  ON public.faturas_transportadora FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can write itens_fatura" ON public.itens_fatura;
CREATE POLICY "Admins can write itens_fatura"
  ON public.itens_fatura FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Privilegios de tabela: sem DELETE para authenticated (estado de antes).
REVOKE INSERT, UPDATE, TRUNCATE ON public.faturas_transportadora FROM authenticated;
GRANT DELETE ON public.faturas_transportadora TO authenticated;
REVOKE INSERT, UPDATE, TRUNCATE ON public.itens_fatura FROM authenticated;
GRANT DELETE ON public.itens_fatura TO authenticated;
GRANT SELECT ON public.faturas_transportadora TO authenticated;
GRANT SELECT ON public.itens_fatura TO authenticated;

COMMIT;
