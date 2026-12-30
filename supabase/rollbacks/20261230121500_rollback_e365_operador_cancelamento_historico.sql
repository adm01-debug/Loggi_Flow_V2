-- Rollback E365: devolve as policies abertas que existiam antes e remove o historico.
DROP TRIGGER IF EXISTS tr_coletas_status_audit ON public.coletas;
DROP TRIGGER IF EXISTS tr_entregas_status_audit ON public.entregas;
DROP FUNCTION IF EXISTS public.registrar_mudanca_status();

ALTER TABLE public.entregas DROP COLUMN IF EXISTS motivo_cancelamento;
ALTER TABLE public.coletas DROP COLUMN IF EXISTS motivo_cancelamento;

DROP POLICY IF EXISTS "Operadores criam entregas" ON public.entregas;
DROP POLICY IF EXISTS "Operadores atualizam entregas" ON public.entregas;
DROP POLICY IF EXISTS "Somente admin exclui entregas" ON public.entregas;
CREATE POLICY "Authenticated users can insert entregas" ON public.entregas FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update entregas" ON public.entregas FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete entregas" ON public.entregas FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "Operadores criam coletas" ON public.coletas;
DROP POLICY IF EXISTS "Operadores atualizam coletas" ON public.coletas;
DROP POLICY IF EXISTS "Somente admin exclui coletas" ON public.coletas;
CREATE POLICY "Authenticated users can insert coletas" ON public.coletas FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update coletas" ON public.coletas FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete coletas" ON public.coletas FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "Somente admin cria fretes internos" ON public.fretes_internos;
DROP POLICY IF EXISTS "Somente admin atualiza fretes internos" ON public.fretes_internos;
DROP POLICY IF EXISTS "Somente admin cria ocorrencias" ON public.ocorrencias;
DROP POLICY IF EXISTS "Somente admin atualiza ocorrencias" ON public.ocorrencias;
DROP POLICY IF EXISTS "Somente admin exclui ocorrencias" ON public.ocorrencias;

DROP FUNCTION IF EXISTS public.pode_operar_logistica(uuid);