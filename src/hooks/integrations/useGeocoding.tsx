import { useState, useCallback } from "react";
import {
  criarResultado,
  resultadoExpirado,
  resultadoTemTrilha,
  type ProvedorDeMapa,
  type ResultadoDoProvedor,
} from "@/lib/maps/contrato";
import { invokeEdge } from "@/lib/edgeClient";

interface GeocodingResult {
  coordinates: { lat: number; lng: number } | null;
  placeName?: string;
  confidence?: number;
  /**
   * Origem da coordenada. Viaja junto porque coordenada nao carrega a origem
   * sozinha: quem desenha no mapa precisa dela para a guarda de licenca
   * (`podeDesenharNoMapa`, src/lib/maps/licenca.ts).
   */
  provedor?: ProvedorDeMapa;
}

interface GeocodingCache {
  [address: string]: ResultadoDoProvedor<GeocodingResult>;
}

// Cache com a trilha do contrato de provedor de mapa (src/lib/maps/contrato.ts):
// a edge `geocode-address` responde por OpenStreetMap (Nominatim/ViaCEP/Photon)
// e o resultado deixa de valer como verdade depois de VALIDADE_DIAS. Persiste em
// localStorage para a validade de 180 dias sobreviver ao reload da página —
// sem isso o cache em memória some a cada recarga e a app reconsulta o geocoder.
const CHAVE_STORAGE = "loggi-flow:geocoding-cache-v1";
const VALIDADE_DIAS = 180;
// A edge `geocode-address` responde por OpenStreetMap (Nominatim/ViaCEP/Photon).
const PROVEDOR_DO_GEOCODER: ProvedorDeMapa = "openstreetmap";

function lerCacheDoStorage(): GeocodingCache {
  try {
    if (typeof window === "undefined" || !window.localStorage) return {};
    const bruto = window.localStorage.getItem(CHAVE_STORAGE);
    if (!bruto) return {};
    const dados = JSON.parse(bruto);
    if (!dados || typeof dados !== "object") return {};
    // "Nao encontrado" pode ser falha passageira do geocoder: nao sobrevive ao reload.
    return Object.fromEntries(
      Object.entries(dados as GeocodingCache).filter(
        ([, e]) => e?.dados?.coordinates,
      ),
    );
  } catch {
    return {};
  }
}

function salvarCacheNoStorage(cache: GeocodingCache): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(CHAVE_STORAGE, JSON.stringify(cache));
  } catch {
    // Storage cheio ou indisponível (modo privado etc.): cache em memória
    // continua valendo pelo resto da sessão, só não sobrevive ao reload.
  }
}

const geocodingCache: GeocodingCache = lerCacheDoStorage();

export const useGeocoding = () => {
  const [isGeocoding, setIsGeocoding] = useState(false);

  const geocodeAddress = useCallback(
    async (address: string): Promise<GeocodingResult> => {
      // Check cache first
      const cacheKey = address.toLowerCase().trim();
      const emCache = geocodingCache[cacheKey];
      // Entrada sem a trilha do contrato (cache antigo ou adulterado no
      // localStorage) nao vale como verdade: cai na consulta a edge.
      if (
        emCache &&
        resultadoTemTrilha(emCache) &&
        !resultadoExpirado(emCache)
      ) {
        return { ...emCache.dados, provedor: emCache.provedor };
      }

      try {
        const data = await invokeEdge("geocode-address", { address });

        const result: GeocodingResult = {
          coordinates: data.coordinates,
          placeName: data.placeName,
          confidence: data.confidence,
          provedor: PROVEDOR_DO_GEOCODER,
        };

        // Cache the result
        geocodingCache[cacheKey] = criarResultado(result, {
          provedor: PROVEDOR_DO_GEOCODER,
          validadeDias: VALIDADE_DIAS,
        });
        salvarCacheNoStorage(geocodingCache);

        return result;
      } catch {
        return { coordinates: null };
      }
    },
    [],
  );

  const geocodeMultipleAddresses = useCallback(
    async (
      addresses: { id: string; address: string }[],
    ): Promise<Map<string, GeocodingResult>> => {
      setIsGeocoding(true);
      const results = new Map<string, GeocodingResult>();

      // Process in batches of 5 to avoid rate limiting
      const batchSize = 5;
      for (let i = 0; i < addresses.length; i += batchSize) {
        const batch = addresses.slice(i, i + batchSize);

        const batchPromises = batch.map(async ({ id, address }) => {
          const result = await geocodeAddress(address);
          return { id, result };
        });

        const batchResults = await Promise.all(batchPromises);

        batchResults.forEach(({ id, result }) => {
          results.set(id, result);
        });

        // Small delay between batches to respect rate limits
        if (i + batchSize < addresses.length) {
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }

      setIsGeocoding(false);
      return results;
    },
    [geocodeAddress],
  );

  const clearCache = useCallback(() => {
    Object.keys(geocodingCache).forEach((key) => delete geocodingCache[key]);
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(CHAVE_STORAGE);
      }
    } catch {
      // ignora falha de storage ao limpar
    }
  }, []);

  return {
    geocodeAddress,
    geocodeMultipleAddresses,
    isGeocoding,
    clearCache,
  };
};
