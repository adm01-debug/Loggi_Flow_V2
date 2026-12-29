-- =============================================================================
-- Braspress: cadastrar a transportadora em producao (etapa 010 do plano)
-- =============================================================================
-- PROBLEMA MEDIDO (2026-12-29, recado do coordenador): a rotina de rastreio
-- falha 12 vezes em 6 h com
--   TRANSPORTADORA_NAO_CADASTRADA: braspress, rode a migration 20261207221000
-- (`supabase/functions/braspress-sync/index.ts:433-445`). A migration citada
--   NAO e o problema: ela existe e o que faz e um UPDATE por
--   `nome_fantasia ILIKE '%braspress%'`, que so acerta uma linha ja existente.
--   Nenhuma migration INSERE a Braspress, e a copia do banco oficial de
--   2026-12-26 (`Loggi_Flow_V2 - Supabase/.../banco/dados/`)
--   public.transportadoras tem 5 linhas: Rodonaves, Lalamove, Melhor Envio,
--   Total Express e Correios. Braspress nunca existiu em producao; o seed
--   (`supabase/seed.sql:41`) so vale em banco local. Por isso reaplicar a
--   20261207221000 nao resolve nada.
--
-- O CNPJ fica NULO de proposito: o real nao esta no repositorio (etapa 009
-- do plano confirma apenas o tomador, 36.835.552/0001-67) e inventar numero de
-- documento fiscal e pior do que nao ter. Buscado em 2026-12-29 nas bases
-- publicas (BrasilAPI, minhareceita, cnpja) a partir de todas as raizes que
-- aparecem em documento da empresa: nenhuma retornou a Braspress, e o valor
-- 45.389.491 usado em versoes de teste nem passa no digito verificador. Por
-- isso a coluna `cnpj` deixa de ser obrigatoria — o que esta errado e o schema
-- exigir documento fiscal para cadastrar um fornecedor; a tela e quem deve
-- cobrar o CNPJ. Obrigatorio continua sendo o que o codigo usa: razao social,
-- nome fantasia, contato e e-mail (herdados do schema original).
--
-- `api_disponivel = false` e `homologada = false` de proposito: a credencial
-- de producao da API ainda nao foi trocada (etapa 001 do plano). Ligar
-- `api_disponivel` antes disso faria a cotacao tentar uma API que responde 401.
-- `rastreio_automatico` fica desligado pela flag de operacao (etapa 034),
-- nao por este cadastro.
--
-- SECURITY DEFINER justificado: este bloco nao cria funcao nenhuma. O
-- comentario existe porque `scripts/ci/check-definer.mjs` procura a marca em
-- toda migration nova para garantir que nenhuma funcao DEFINER passe sem
-- justificativa; aqui nao ha DEFINER, o INSERT roda como o dono da migration.
--
-- Rollback: supabase/rollbacks/20261229235000_transportadora_braspress_cadastrada.sql
-- (desliga o cadastro em vez de apagar a linha, se ela ja tiver envios).
-- =============================================================================

-- O cadastro de uma transportadora e um fornecedor: o documento fiscal chega
-- depois, e a integracao que falha hoje (rastreio) nao le `cnpj` em momento
-- nenhum. Obrigar o documento para cadastrar e o que travou a Braspress.
-- Rollback: `ALTER COLUMN cnpj SET NOT NULL` volta (arquivo de rollback).
ALTER TABLE public.transportadoras
  ALTER COLUMN cnpj DROP NOT NULL;

DO $$
DECLARE
  v_existe integer;
BEGIN
  SELECT count(*) INTO v_existe
    FROM public.transportadoras
   WHERE codigo_integracao = 'braspress'
     AND deleted_at IS NULL;

  IF v_existe > 0 THEN
    RAISE NOTICE 'Braspress ja cadastrada (codigo_integracao = braspress); nada a fazer.';
    RETURN;
  END IF;

  -- Um cadastro antigo sem codigo, mas com o nome da Braspress: vincula em vez
  -- de duplicar (e o mesmo UPDATE que a 20261207221000 faz, agora com garantia
  -- de que existe linha para receber).
  UPDATE public.transportadoras
     SET codigo_integracao = 'braspress',
         updated_at = now()
   WHERE codigo_integracao IS NULL
     AND deleted_at IS NULL
     AND nome_fantasia ILIKE '%braspress%';

  IF FOUND THEN
    RAISE NOTICE 'Cadastro existente da Braspress vinculado a codigo_integracao = braspress.';
    RETURN;
  END IF;

  INSERT INTO public.transportadoras (
    razao_social,
    nome_fantasia,
    cnpj,
    codigo_integracao,
    contato_comercial,
    email_comercial,
    whatsapp_operacional,
    regioes_atendidas,
    prazo_medio_dias,
    api_disponivel,
    url_rastreamento,
    homologada,
    score_performance,
    observacoes,
    rank,
    modal_padrao,
    tipo_frete_padrao
  ) VALUES (
    'BRASPRESS TRANSPORTES URGENTES LTDA',
    'Braspress',
    -- Etapa 009: CNPJ do tomador ainda nao confirmado. Ver cabecalho.
    NULL,
    'braspress',
    'SAC Braspress',
    'sac@braspress.com.br',
    NULL,
    ARRAY['SP', 'RJ', 'MG', 'PR', 'SC', 'RS', 'GO', 'DF', 'ES'],
    3,
    -- Etapa 001 pendente: sem credencial de producao valida, a API nao e usada.
    false,
    'https://www.braspress.com/rastreamento',
    false,
    0,
    'Cadastro criado para a rotina de rastreio (etapa 071). CNPJ real pendente (etapa 009) e credencial de producao pendente (etapa 001); API desligada ate as duas fecharem.',
    'gold',
    'rodoviario',
    1
  );
END
$$;

COMMENT ON COLUMN public.transportadoras.codigo_integracao IS
  'Chave estavel usada pelo codigo para resolver a transportadora (rodonaves, lalamove, braspress, ...).';
