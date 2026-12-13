-- Etapa 015 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.
--
-- Até aqui modal padrão, tipo de frete padrão, fator de cubagem e limite de
-- peso por modal só existiam em código/ambiente: trocar o teto de uma
-- transportadora exigia deploy. As colunas passam a ser a fonte; o ambiente
-- continua como sobreposição de emergência (ver `_shared/carrierConfigTransportadora.ts`).
--
-- `codigo_integracao` é o vínculo com o slug do `carrier-gateway`
-- (`braspress`, `rodonaves`, ...) — é por ele que o gateway acha a linha.

ALTER TABLE public.transportadoras
  ADD COLUMN IF NOT EXISTS codigo_integracao TEXT,
  ADD COLUMN IF NOT EXISTS modal_padrao TEXT,
  ADD COLUMN IF NOT EXISTS tipo_frete_padrao SMALLINT,
  ADD COLUMN IF NOT EXISTS fator_cubagem NUMERIC(10, 4),
  ADD COLUMN IF NOT EXISTS limite_peso_modal JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.transportadoras.codigo_integracao IS
  'Slug do carrier-gateway (braspress, rodonaves, melhor-envio, lalamove, total-express, frota)';
COMMENT ON COLUMN public.transportadoras.modal_padrao IS
  'Modal usado na cotação quando o pedido não informa um (ex.: R rodoviário, A aéreo)';
COMMENT ON COLUMN public.transportadoras.tipo_frete_padrao IS
  '1 = CIF, 2 = FOB, 3 = consignado; usado quando o pedido não informa';
COMMENT ON COLUMN public.transportadoras.fator_cubagem IS
  'Divisor de cubagem da transportadora (ex.: 6000 kg/m³ para aéreo)';
COMMENT ON COLUMN public.transportadoras.limite_peso_modal IS
  'Peso máximo em kg por modal, chave = modal em minúsculas (ex.: {"a": 500, "r": 5000})';

ALTER TABLE public.transportadoras
  DROP CONSTRAINT IF EXISTS transportadoras_tipo_frete_padrao_check,
  ADD CONSTRAINT transportadoras_tipo_frete_padrao_check
    CHECK (tipo_frete_padrao IS NULL OR tipo_frete_padrao IN (1, 2, 3));

ALTER TABLE public.transportadoras
  DROP CONSTRAINT IF EXISTS transportadoras_fator_cubagem_check,
  ADD CONSTRAINT transportadoras_fator_cubagem_check
    CHECK (fator_cubagem IS NULL OR fator_cubagem > 0);

CREATE UNIQUE INDEX IF NOT EXISTS transportadoras_codigo_integracao_key
  ON public.transportadoras (codigo_integracao)
  WHERE codigo_integracao IS NOT NULL AND deleted_at IS NULL;