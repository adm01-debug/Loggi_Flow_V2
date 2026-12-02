-- Ficha 09-10 (interruptor de gateway de frete)
--
-- Problema: `public.freight_integration_mappings` so tinha PK e FK (CREATE TABLE em
-- 20260517130051_ed84f541-8a5b-4134-a575-664859194fff.sql:14-22). A tela
-- /configuracoes-frete inseria gateway sem checar duplicata, e com 2+ linhas para a mesma
-- transportadora o receptor nao conseguia dizer se o interruptor estava ligado
-- (`.maybeSingle()` devolvia PGRST116 e o evento era processado mesmo desligado).
--
-- Decisao: UNIQUE por (transportadora_id, source_type), nao por transportadora_id sozinho,
-- porque webhook / api / file sao gateways legitimamente diferentes da mesma transportadora.
--
-- Validacao do dado atual (medida por SELECT no banco oficial jvfhclubfpxrtrrazrgr em
-- 2026-12-02): a tabela tem 0 linhas e nenhuma duplicata por (transportadora_id,
-- source_type), portanto o indice nao quebra na criacao.
--
-- Observacao: `transportadora_id` e NULL-avel e no Postgres NULLs sao distintos entre si,
-- logo mapeamentos sem transportadora (gateway generico) continuam podendo repetir.
CREATE UNIQUE INDEX IF NOT EXISTS freight_integration_mappings_transportadora_source_key
  ON public.freight_integration_mappings (transportadora_id, source_type);
