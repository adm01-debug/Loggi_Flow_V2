-- Rollback de 20261206205300_transportadora_nasce_nao_homologada.sql (RB-092).
--
-- O que NAO volta:
--   - O default `homologada = true` e `data_homologacao = now()` voltam, mas transportadora criada
--     enquanto a migration valeu continua `homologada = false` (nao e promovida aqui: promover sem
--     checklist e justamente o defeito corrigido).
--   - As colunas de copia da homologacao do Singu (origem legado/singu, id e validade) sao apagadas;
--     quem foi homologado pelo Singu continua `homologada = true`, mas perde a referencia.
--   - `homologada` deixa de ser NOT NULL; nenhuma linha volta a NULL.

DROP TRIGGER IF EXISTS a_exige_transportadora_homologada ON public.cotacoes_multicanal;
DROP TRIGGER IF EXISTS a_exige_transportadora_homologada ON public.coletas;
DROP FUNCTION IF EXISTS public.fn_exige_transportadora_homologada();

DROP TRIGGER IF EXISTS a_guarda_homologacao_transportadora ON public.transportadoras;
DROP FUNCTION IF EXISTS public.fn_guarda_homologacao_transportadora();

ALTER TABLE public.transportadoras
  DROP CONSTRAINT IF EXISTS transportadoras_homologada_tem_origem_chk,
  DROP CONSTRAINT IF EXISTS transportadoras_homologacao_origem_chk;

ALTER TABLE public.transportadoras
  ALTER COLUMN homologada DROP NOT NULL,
  ALTER COLUMN homologada SET DEFAULT true,
  ALTER COLUMN data_homologacao SET DEFAULT now();

ALTER TABLE public.transportadoras
  DROP COLUMN IF EXISTS homologacao_validade,
  DROP COLUMN IF EXISTS homologacao_singu_id,
  DROP COLUMN IF EXISTS homologacao_origem;

COMMENT ON COLUMN public.transportadoras.homologada IS NULL;
