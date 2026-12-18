import { log } from "../_shared/logger.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";

/**
 * Geocodificacao por OpenStreetMap (Nominatim) com apoio do ViaCEP e fallback Photon.
 * Substitui a API do Mapbox apos a revogacao do token herdado do Lovable.
 * Mesma base de dados (OSM), sem token e sem limite de faturamento.
 */

// A politica do Nominatim exige um User-Agent identificavel.
const USER_AGENT =
  "LoggiFlowV2/1.0 (logistica; github.com/adm01-debug/Loggi_Flow_V2)";

const ALLOWED_HOSTS = [
  "nominatim.openstreetmap.org",
  "photon.komoot.io",
  "viacep.com.br",
];

interface Coordinates {
  lat: number;
  lng: number;
}

interface GeocodeHit {
  coordinates: Coordinates;
  placeName: string;
  confidence: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Consulta o Nominatim (OpenStreetMap). */
async function viaNominatim(address: string): Promise<GeocodeHit | null> {
  const url =
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}` +
    `&format=jsonv2&countrycodes=br&limit=1&addressdetails=1`;

  const res = await safeFetch(url, {
    timeout: 8000,
    allowedHosts: ALLOWED_HOSTS,
    headers: { "User-Agent": USER_AGENT, "Accept-Language": "pt-BR" },
  });

  if (!res.ok) {
    log.error("Nominatim respondeu", { status: res.status });
    return null;
  }

  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) return null;

  const hit = data[0];
  const lat = Number(hit.lat);
  const lng = Number(hit.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return {
    coordinates: { lat, lng },
    placeName: hit.display_name ?? address,
    confidence: typeof hit.importance === "number" ? hit.importance : 0.5,
  };
}

/** Normaliza o endereco a partir do CEP usando a base dos Correios (ViaCEP). */
async function enderecoViaCep(address: string): Promise<string | null> {
  const match = address.match(/\b(\d{5})-?(\d{3})\b/);
  if (!match) return null;

  const cep = `${match[1]}${match[2]}`;
  const res = await safeFetch(`https://viacep.com.br/ws/${cep}/json/`, {
    timeout: 6000,
    allowedHosts: ALLOWED_HOSTS,
  });
  if (!res.ok) return null;

  const data = await res.json();
  if (!data || data.erro || !data.logradouro) return null;

  return [data.logradouro, data.bairro, data.localidade, data.uf, "Brasil"]
    .filter(Boolean)
    .join(", ");
}

/** Fallback: Photon (Komoot), tambem sobre dados OSM, restrito ao bounding box do Brasil. */
async function viaPhoton(address: string): Promise<GeocodeHit | null> {
  const url =
    `https://photon.komoot.io/api/?q=${encodeURIComponent(address)}&limit=1` +
    `&bbox=-74.0,-34.0,-34.0,5.3`;

  const res = await safeFetch(url, {
    timeout: 8000,
    allowedHosts: ALLOWED_HOSTS,
    headers: { "User-Agent": USER_AGENT },
  });
  if (!res.ok) return null;

  const data = await res.json();
  const feature = data?.features?.[0];
  const coords = feature?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;

  const [lng, lat] = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const p = feature.properties ?? {};
  const placeName = [p.name, p.street, p.housenumber, p.city, p.postcode]
    .filter(Boolean)
    .join(", ");

  return {
    coordinates: { lat, lng },
    placeName: placeName || address,
    confidence: 0.4,
  };
}

/** Endereço brasileiro cabe folgado em 300; o Nominatim recusa acima disso. */
const MAX_ADDRESS = 300;

type ResultadoEndereco =
  | { ok: true; address: string }
  | { ok: false; codigo: string; erro: string };

export function validarEndereco(bruto: unknown): ResultadoEndereco {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) {
    return { ok: false, codigo: "invalid_type", erro: "corpo precisa ser um objeto JSON" };
  }
  const address = (bruto as Record<string, unknown>).address;
  if (typeof address !== "string") {
    return { ok: false, codigo: "invalid_type", erro: "address precisa ser texto" };
  }
  const limpo = address.trim();
  if (limpo.length === 0) {
    return { ok: false, codigo: "invalid_length", erro: "address não pode ser vazio" };
  }
  if (limpo.length > MAX_ADDRESS) {
    return {
      ok: false,
      codigo: "invalid_length",
      erro: `address até ${MAX_ADDRESS} caracteres`,
    };
  }
  // Sem letra ou número não é endereço — e evita gastar consulta com lixo.
  if (!/[a-zA-Z0-9]/.test(limpo)) {
    return { ok: false, codigo: "invalid_format", erro: "address sem conteúdo" };
  }
  return { ok: true, address: limpo };
}
export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...headers, "Content-Type": "application/json" },
    });

  // Ficha 07-06: sem isto, a chave publica (anon) bastava para chamar.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return json({ error: "unauthorized" }, 401);
  }

  try {
    // Etapa 070: o endereço ia cru para o Nominatim, que pede no máximo 1
    // consulta por segundo. Um texto de 100 KB, um endereço de 6.000
    // caracteres ou um objeto no lugar da string consumiam a cota de todos.
    const bruto: unknown = await req.json().catch(() => null);
    const validado = validarEndereco(bruto);
    if (!validado.ok) {
      return json(
        {
          code: "VALIDATION_FAILED",
          message: validado.erro,
          fields: [{ path: "address", code: validado.codigo, message: validado.erro }],
        },
        422,
      );
    }
    const address = validado.address;

    // `log.info` já mascara PII no objeto (o e-mail/telefone do endereço
    // saíam crus na mensagem).
    log.info("Geocoding address:", { address });

    // 1) Endereco como veio
    let hit = await viaNominatim(address);

    // 2) Endereco normalizado pelo CEP (base dos Correios)
    if (!hit) {
      const normalizado = await enderecoViaCep(address);
      if (normalizado && normalizado !== address) {
        // A politica de uso do Nominatim pede no maximo 1 consulta por segundo.
        await sleep(1100);
        hit = await viaNominatim(normalizado);
      }
    }

    // 3) Fallback em outro servidor OSM
    if (!hit) {
      hit = await viaPhoton(address);
    }

    if (!hit) {
      log.info("No results found for address:", { address });
      return json({ coordinates: null, message: "Address not found" });
    }

    log.info(
      `Geocoded: ${address} -> ${hit.coordinates.lat}, ${hit.coordinates.lng}`,
    );

    return json({
      coordinates: hit.coordinates,
      placeName: hit.placeName,
      confidence: hit.confidence,
    });
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    log.error("Geocoding error:", { error: errorMessage });
    return json({ error: errorMessage }, 500);
  }
};

if (import.meta.main) Deno.serve(handler);
