import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { getWeather } from "../_shared/weather.ts";

// Padrão: São Paulo (mesmo de antes), usado quando lat/lon não são enviados.
const PADRAO = { lat: -23.5505, lon: -46.6333 };

/** Lê lat/lon da query ou do corpo JSON e valida faixa; null = coordenada inválida. */
async function lerCoordenadas(req: Request): Promise<{ lat: number; lon: number } | null> {
  const url = new URL(req.url);
  let lat: unknown = url.searchParams.get("lat");
  let lon: unknown = url.searchParams.get("lon");
  if (lat == null && lon == null && req.method === "POST") {
    const corpo = await req.json().catch(() => ({}));
    lat = corpo?.lat;
    lon = corpo?.lon;
  }
  if (lat == null && lon == null) return PADRAO;
  const la = Number(lat);
  const lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) {
    return null;
  }
  return { lat: la, lon: lo };
}

serve(async (req) => {
  const headers = { ...getCorsHeaders(req), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }

  try {
    const coords = await lerCoordenadas(req);
    if (!coords) {
      return new Response(
        JSON.stringify({ error: "INVALID_COORDINATES", message: "lat deve estar entre -90 e 90 e lon entre -180 e 180" }),
        { headers, status: 400 },
      );
    }
    // Mesma fonte e normalização das functions de IA; sem chave ou com falha externa
    // responde available:false em vez de derrubar a chamada.
    const clima = await getWeather(coords.lat, coords.lon);
    return new Response(JSON.stringify({ ...coords, ...clima }), { headers, status: 200 });
  } catch (error) {
    log.error("Weather lookup failed:", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), { headers, status: 500 });
  }
});
