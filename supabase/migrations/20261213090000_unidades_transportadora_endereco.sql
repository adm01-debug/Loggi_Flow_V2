-- =============================================================================
-- Etapa 096 — Endereco da unidade para retirada pelo cliente
-- =============================================================================
-- Medido em 2026-12-13: `unidades_transportadora` guarda codigo, sigla, cidade
-- e IBGE, mas nao o endereco. Sem ele o operador nao consegue dizer ao cliente
-- onde retirar quando a RTE devolve o StepCode 29 ("cliente retirou na
-- transportadora") e o frete fica preso no balcao.
--
-- Colunas novas, todas opcionais: unidade sem endereco continua valida e a tela
-- avisa que falta cadastro em vez de inventar dado.
-- =============================================================================

ALTER TABLE public.unidades_transportadora
  ADD COLUMN IF NOT EXISTS logradouro text,
  ADD COLUMN IF NOT EXISTS numero text,
  ADD COLUMN IF NOT EXISTS complemento text,
  ADD COLUMN IF NOT EXISTS bairro text,
  ADD COLUMN IF NOT EXISTS cep text,
  ADD COLUMN IF NOT EXISTS telefone text,
  ADD COLUMN IF NOT EXISTS horario_funcionamento text;

COMMENT ON COLUMN public.unidades_transportadora.logradouro IS
  'Rua/avenida da unidade, usada na mensagem de retirada ao cliente. Etapa 096.';
COMMENT ON COLUMN public.unidades_transportadora.numero IS
  'Numero do imovel da unidade. Etapa 096.';
COMMENT ON COLUMN public.unidades_transportadora.complemento IS
  'Complemento do endereco da unidade (sala, galpao). Etapa 096.';
COMMENT ON COLUMN public.unidades_transportadora.bairro IS
  'Bairro da unidade. Etapa 096.';
COMMENT ON COLUMN public.unidades_transportadora.cep IS
  'CEP da unidade, 8 digitos sem hifen. Etapa 096.';
COMMENT ON COLUMN public.unidades_transportadora.telefone IS
  'Telefone do balcao de retirada, exibido ao cliente. Etapa 096.';
COMMENT ON COLUMN public.unidades_transportadora.horario_funcionamento IS
  'Horario de atendimento do balcao, texto livre (ex.: seg-sex 8h-18h). Etapa 096.';

-- CEP da unidade so entra em 8 digitos: a tela mostra o numero do CEP ao
-- cliente e um CEP curto nao serve para localizar a filial.
ALTER TABLE public.unidades_transportadora
  DROP CONSTRAINT IF EXISTS unidades_transportadora_cep_formato;
ALTER TABLE public.unidades_transportadora
  ADD CONSTRAINT unidades_transportadora_cep_formato
  CHECK (cep IS NULL OR cep ~ '^[0-9]{8}$');
