import { log } from "../_shared/logger.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";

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

    // O schema Zod de `contract.ts` e quem recusa, sobre o corpo cru e depois do
    // `requireUser` acima: quem nao prova identidade recebe 401, nao um 422 que
    // confirmaria o formato esperado. Ate aqui o schema nao existia e a recusa
    // saia num 422 proprio desta funcao, sem `version` nem `requestId`; agora sai
    // no envelope unico de `_shared/contracts` (422 `VALIDATION_FAILED` com
    // `fields[].path`), o mesmo que o front ja le nos webhooks.
    //
    // O `.trim()` do schema tambem normaliza: o `address` que sai daqui ja vem
    // aparado, o mesmo texto que o antigo `validarEndereco` devolvia. Com isso
    // nao sobrou nenhum caminho que aquele 422 proprio pudesse alcancar, e o
    // teto de 300 e o regex passam a viver so em `contract.ts`.
    let address: string;
    try {
      address = validarCom(contratoDeEntrada, bruto).address;
    } catch (err) {
      const falha =
        err instanceof ContractFailure
          ? err
          : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }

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
