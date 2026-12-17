import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Resposta da edge function `get-weather-data` (coordenadas + `WeatherSnapshot`). */
export interface ClimaAtual {
  lat: number;
  lon: number;
  /** false = sem chave OpenWeather ou falha externa: a function responde 200 e não derruba a tela. */
  available: boolean;
  condition?: string;
  tempC?: number;
  humidity?: number;
  rainLast1hMm?: number;
  windMps?: number;
  summary: string;
  fetchedAt: string;
}

/** Mesma validação da function: latitude ±90, longitude ±180. */
export function coordenadaValida(
  lat: number | null | undefined,
  lon: number | null | undefined,
): lat is number {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}

/**
 * Clima atual de uma coordenada via edge function `get-weather-data`
 * (OpenWeather, chave só no secret da function). Só consulta com coordenada
 * válida; a chave de cache arredonda a 2 casas (~1 km) para entregas vizinhas
 * dividirem a mesma resposta.
 */
export function useClimaAtual(
  lat: number | null | undefined,
  lon: number | null | undefined,
) {
  const valida = coordenadaValida(lat, lon);
  return useQuery({
    queryKey: [
      "clima-atual",
      valida ? lat.toFixed(2) : null,
      valida ? (lon as number).toFixed(2) : null,
    ],
    enabled: valida,
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<ClimaAtual> => {
      const { data, error } = await supabase.functions.invoke<ClimaAtual>(
        "get-weather-data",
        { body: { lat, lon } },
      );
      if (error) throw error;
      if (!data || typeof data.available !== "boolean") {
        throw new Error("Resposta inválida do serviço de clima");
      }
      return data;
    },
  });
}
