-- Rollback de 20261230090000_e170_arquivar_nao_apagar.sql
--
-- NAO devolve a policy "Allow all for authenticated" (era o defeito da E170).
-- Se for preciso reabrir o gerenciamento, faca com admin: "Admins manage ..." ja cobre.
--
-- GUARDA: se ja existe registro arquivado, este rollback APAGA a prova de quem arquivou,
-- quando e por que. Recusa e manda fazer o desarquivamento antes, em vez de destruir dado.

-- GUARDA: este arquivo abre transacao propria. O `raise` de recusa so desfaz
-- tudo se houver transacao -- sem ela o psql segue e executa os `drop`
-- abaixo da recusa. Rode com: psql -v ON_ERROR_STOP=1 --single-transaction


BEGIN;
DO $guarda$
DECLARE
  v_total bigint := 0;
  v_parte bigint;
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['entregas', 'coletas', 'clientes', 'fornecedores', 'transportadoras', 'ocorrencias'] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = t AND column_name = 'deleted_at') THEN
      EXECUTE format('SELECT count(*) FROM public.%I WHERE deleted_at IS NOT NULL', t) INTO v_parte;
      v_total := v_total + v_parte;
    END IF;
  END LOOP;

  IF v_total > 0 THEN
    RAISE EXCEPTION
      'rollback recusado: % registro(s) arquivado(s). O rollback apagaria a coluna deleted_by/delete_reason e perderia quem arquivou e por que. Desarquive antes (UPDATE ... SET deleted_at = NULL) e rode de novo.',
      v_total USING ERRCODE = '55000';
  END IF;
END
$guarda$;

DROP FUNCTION IF EXISTS public.arquivar_registro(text, uuid, text);

DROP INDEX IF EXISTS public.idx_entregas_deleted_at;
DROP INDEX IF EXISTS public.idx_coletas_deleted_at;
DROP INDEX IF EXISTS public.idx_clientes_deleted_at;
DROP INDEX IF EXISTS public.idx_fornecedores_deleted_at;
DROP INDEX IF EXISTS public.idx_transportadoras_deleted_at;
DROP INDEX IF EXISTS public.idx_ocorrencias_deleted_at;

ALTER TABLE public.entregas DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.entregas DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.coletas DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.coletas DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.clientes DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.clientes DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.fornecedores DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.fornecedores DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.transportadoras DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.transportadoras DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS deleted_by;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS delete_reason;
ALTER TABLE public.ocorrencias DROP COLUMN IF EXISTS deleted_at;

COMMIT;
