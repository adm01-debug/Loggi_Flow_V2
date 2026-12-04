-- Ficha 09-10 (interruptor de gateway de frete) — unicidade do codigo da transportadora
--
-- Contexto medido no banco oficial jvfhclubfpxrtrrazrgr em 2026-12-02 (SELECT via MCP):
--   - `public.transportadoras` tem 22 colunas e NENHUMA de codigo/slug; `nome_fantasia` vale
--     {Rodonaves, Lalamove, Total Express, Correios, Melhor Envio} e nunca casa com o codigo
--     que a transportadora manda no webhook (ex. "RTE").
--   - `public.entregas` tem 0 linhas, logo resolver a transportadora pela entrega citada no
--     evento tambem nao funciona hoje.
--   - `public.freight_integration_mappings` tem (id, transportadora_id, source_type,
--     mapping_config jsonb NOT NULL, is_active, created_at) e 0 linhas.
--
-- Decisao: o codigo e dado do GATEWAY, nao da transportadora, e passa a morar em
-- `mapping_config.codigo_externo` — o mesmo jsonb que a tela /configuracoes-frete ja gravava
-- com `endpoint_url`. Nenhuma coluna nova e necessaria (o jsonb existe e e NOT NULL), logo
-- nenhuma alteracao de tipo no app nem DDL de coluna em producao.
--
-- O que ESTA migration faz: garante que dois gateways de webhook nao reivindiquem o mesmo
-- codigo. Com duas linhas de mesmo codigo a decisao fica ambigua — o receptor so recusa quando
-- TODAS as linhas lidas estao `is_active = false`, portanto uma linha ligada liberaria o evento
-- que a outra manda barrar. Mesma classe de bug do UNIQUE da migration 20261202180000.
--
-- `upper(...)` porque a comparacao no receptor e sem diferenciar maiuscula/minuscula
-- (`ilike` sem curinga). Parcial porque gateway sem codigo continua permitido (e o estado de
-- quem so usa uuid) e NULLs nao devem colidir entre si.
CREATE UNIQUE INDEX IF NOT EXISTS freight_integration_mappings_codigo_externo_key
  ON public.freight_integration_mappings (
    source_type,
    upper(mapping_config ->> 'codigo_externo')
  )
  WHERE mapping_config ->> 'codigo_externo' IS NOT NULL;
