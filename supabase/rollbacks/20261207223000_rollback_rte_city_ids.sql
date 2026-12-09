-- Reverte 20261207223000 (etapa 022): remove o mapa CEP -> CityId.
-- Atencao: cotacoes voltam a sair sem CityId resolvido.
DROP TABLE IF EXISTS public.rte_city_ids CASCADE;
