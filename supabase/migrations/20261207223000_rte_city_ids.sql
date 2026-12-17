-- =============================================================================
-- Etapa 022 — Mapa CEP -> CityId Rodonaves
-- =============================================================================
-- Medido em 2026-12-07: `gera-cotacao` repassa o corpo adiante
-- (`rodonaves-api/index.ts:869`) e nao existe nenhuma tabela CEP -> CityId
-- (0 ocorrencias de rte_city_ids no repo). Sem CityId a cotacao sai com 99999 e
-- a RTE recusa. A resolucao por `unittocity` custa chamada e nem sempre devolve.
--
-- Regras fechadas de proposito:
--   * `cep` e opcional: o CityId e da cidade, nao do CEP — varias cidades sao
--     descobertas por cidade/UF e depois completadas por CEP;
--   * unico por CEP quando preenchido e unico por (cidade, uf);
--   * `fonte` diz de onde veio (descoberto na cotacao, mapa estatico, manual)
--     porque isso decide se pode ser sobrescrito;
--   * a carga inicial sao os tres CityIds ja confirmados em auditoria.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.rte_city_ids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cep text,
  city_id integer NOT NULL,
  cidade text NOT NULL,
  uf text NOT NULL,
  codigo_ibge text,
  fonte text NOT NULL DEFAULT 'descoberto',
  confirmado_em timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT rte_city_ids_cep_formato CHECK (cep IS NULL OR cep ~ '^[0-9]{8}$'),
  CONSTRAINT rte_city_ids_uf_formato CHECK (uf ~ '^[A-Z]{2}$'),
  CONSTRAINT rte_city_ids_city_id_positivo CHECK (city_id > 0 AND city_id <> 99999),
  CONSTRAINT rte_city_ids_fonte_valida
    CHECK (fonte IN ('descoberto', 'mapa_estatico', 'manual', 'unittocity'))
);

COMMENT ON TABLE public.rte_city_ids IS
  'Mapa CEP/cidade -> CityId da Rodonaves; evita cotacao com CityId 99999. Etapa 022.';
COMMENT ON COLUMN public.rte_city_ids.fonte IS
  'descoberto = obtido numa cotacao bem-sucedida; mapa_estatico = importado; unittocity = API de unidade.';

CREATE UNIQUE INDEX IF NOT EXISTS rte_city_ids_cep_unico
  ON public.rte_city_ids (cep)
  WHERE cep IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS rte_city_ids_cidade_unico
  ON public.rte_city_ids (lower(cidade), uf);

CREATE INDEX IF NOT EXISTS rte_city_ids_city_id_idx
  ON public.rte_city_ids (city_id);

DROP TRIGGER IF EXISTS rte_city_ids_updated_at ON public.rte_city_ids;
CREATE TRIGGER rte_city_ids_updated_at
  BEFORE UPDATE ON public.rte_city_ids
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.rte_city_ids ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read rte_city_ids" ON public.rte_city_ids;
CREATE POLICY "Authenticated can read rte_city_ids"
  ON public.rte_city_ids FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can write rte_city_ids" ON public.rte_city_ids;
CREATE POLICY "Admins can write rte_city_ids"
  ON public.rte_city_ids FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.rte_city_ids TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rte_city_ids TO service_role;

-- CityIds confirmados em auditoria (docs/audit/2026-11-29_planos_verificacao.json).
INSERT INTO public.rte_city_ids (city_id, cidade, uf, codigo_ibge, fonte, confirmado_em)
VALUES
  (9668, 'São Paulo', 'SP', '3550308', 'descoberto', '2026-11-29T00:00:00Z'),
  (8997, 'Ribeirão Preto', 'SP', '3543402', 'descoberto', '2026-11-29T00:00:00Z'),
  (3065, 'Curitiba', 'PR', '4106902', 'descoberto', '2026-11-29T00:00:00Z')
ON CONFLICT (lower(cidade), uf) DO NOTHING;
