import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { getWeather } from "../_shared/weather.ts";
import { requireUser } from "../_shared/auth.ts";

// Padrão: São Paulo (mesmo de antes), usado quando lat/lon não são enviados.
const PADRAO = { lat: -23.5505, lon: -46.6333 };

/** Lê lat/lon da query ou do corpo JSON e valida a faixa; lança se a coordenada for inválida. */
async function lerCoordenadas(
  req: Request,
): Promise<{ lat: number; lon: number }> {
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
  if (
    !Number.isFinite(la) ||
    !Number.isFinite(lo) ||
    Math.abs(la) > 90 ||
    Math.abs(lo) > 180
  ) {
    throw new RangeError(
      `coordenadas invalidas: lat=${String(lat)} lon=${String(lon)}`,
    );
  }
  return { lat: la, lon: lo };
}

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  // Ficha 07-06: sem isto, a chave publica (anon) bastava para chamar.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      headers: { ...headers, "Content-Type": "application/json" },
      status: 401,
    });
  }

  try {
    const coords = await lerCoordenadas(req);
    // Mesma fonte e normalização das functions de IA (_shared/weather.ts, que tem o guard
    // de OPENWEATHER_API_KEY): sem chave ou com falha externa responde available:false.
    const clima = await getWeather(coords.lat, coords.lon);
    return new Response(JSON.stringify({ ...coords, ...clima }), {
      headers: { ...headers, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    // Coordenada fora da faixa e erro do chamador (422); o resto e falha
    // nossa ou do provedor e nao deve ser rotulado como "pedido invalido".
    if (error instanceof RangeError) {
      log.warn("Weather lookup rejected:", { motivo: error.message });
      return new Response(JSON.stringify({ error: "VALIDATION_FAILED" }), {
        headers: { ...headers, "Content-Type": "application/json" },
        status: 422,
      });
    }
    log.error("Weather lookup failed:", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response(JSON.stringify({ error: "UPSTREAM_ERROR" }), {
      headers: { ...headers, "Content-Type": "application/json" },
      status: 502,
    });
  }
};

if (import.meta.main) Deno.serve(handler);
