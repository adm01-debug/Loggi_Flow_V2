import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { getWeather } from "../_shared/weather.ts";
import { requireUser } from "../_shared/auth.ts";
import {
  dentroDaFaixa,
  LIMITE_LAT,
  LIMITE_LON,
  v1 as contratoDeEntrada,
} from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import {
  ContractFailure,
  type ContractFieldError,
} from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";

/** Unica versao deste contrato; a function nao negocia versao por header. */
const VERSAO_DO_CONTRATO = "v1";

/** Corpo POST depois do contrato: so `lat`/`lon` sao lidos daqui. */
type CorpoDeCoordenadas = { lat?: unknown; lon?: unknown };

// Padrão: São Paulo (mesmo de antes), usado quando lat/lon não são enviados.
const PADRAO = { lat: -23.5505, lon: -46.6333 };

/**
 * Lê lat/lon da query ou do corpo já validado e valida a faixa; lança
 * `ContractFailure` com o campo no `fields[].path` se a coordenada for
 * inválida, para a recusa sair no mesmo envelope do schema.
 */
function lerCoordenadas(
  url: URL,
  corpo: CorpoDeCoordenadas | undefined,
): { lat: number; lon: number } {
  let lat: unknown = url.searchParams.get("lat");
  let lon: unknown = url.searchParams.get("lon");
  if (lat == null && lon == null && corpo) {
    lat = corpo.lat;
    lon = corpo.lon;
  }
  if (lat == null && lon == null) return PADRAO;
  // Mesma faixa do schema (`contract.ts`), aplicada aqui porque a query string
  // nao passa por ele. Um erro por campo, com o caminho que o front usa.
  const fora: ContractFieldError[] = [];
  if (!dentroDaFaixa(lat, LIMITE_LAT)) {
    fora.push({
      path: "lat",
      code: "custom",
      message: `coordenada nao e numerica ou passa de ${LIMITE_LAT}`,
    });
  }
  if (!dentroDaFaixa(lon, LIMITE_LON)) {
    fora.push({
      path: "lon",
      code: "custom",
      message: `coordenada nao e numerica ou passa de ${LIMITE_LON}`,
    });
  }
  if (fora.length > 0) {
    throw new ContractFailure("VALIDATION_FAILED", "Payload invalido.", fora);
  }
  return { lat: Number(lat), lon: Number(lon) };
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
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "X-Contract-Version": VERSAO_DO_CONTRATO,
      },
      status: 401,
    });
  }

  // Contrato v1 (`contract.ts`) ligado ao handler. O corpo so e lido quando o
  // POST nao traz lat/lon na query — a mesma condicao que `lerCoordenadas`
  // usava — e a validacao roda logo depois do parse do JSON e DEPOIS do
  // `requireUser` acima: quem nao prova identidade recebe 401, nao um 422 que
  // confirmaria o formato esperado. JSON quebrado continua virando `{}`, como
  // antes do schema, para nao trocar um 200 por uma recusa nova.
  const url = new URL(req.url);
  const semCoordenadaNaQuery =
    url.searchParams.get("lat") == null && url.searchParams.get("lon") == null;
  let corpo: CorpoDeCoordenadas | undefined;
  if (semCoordenadaNaQuery && req.method === "POST") {
    corpo = (await req.json().catch(() => ({}))) as CorpoDeCoordenadas;
    let erroDeContrato: Error | undefined;
    try {
      validarCom<unknown>(contratoDeEntrada, corpo);
    } catch (err) {
      erroDeContrato = err as Error;
    }
    if (erroDeContrato) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
      // So os caminhos dos campos: o corpo nao entra no log.
      log.warn("Weather payload recusado pelo contrato:", {
        campos: falha.fields.map((f) => f.path),
      });
      return fail(falha, req, {
        version: VERSAO_DO_CONTRATO,
        requestId: requestIdDe(req),
      });
    }
  }

  try {
    const coords = lerCoordenadas(url, corpo);
    // Mesma fonte e normalização das functions de IA (_shared/weather.ts, que tem o guard
    // de OPENWEATHER_API_KEY): sem chave ou com falha externa responde available:false.
    const clima = await getWeather(coords.lat, coords.lon);
    return new Response(JSON.stringify({ ...coords, ...clima }), {
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "X-Contract-Version": VERSAO_DO_CONTRATO,
      },
      status: 200,
    });
  } catch (error) {
    // Coordenada fora da faixa e erro do chamador (422) e sai no MESMO
    // envelope do schema: antes este ramo respondia
    // `{"error":"VALIDATION_FAILED"}`, sem `code`, `message` nem
    // `fields[].path` (medido com `{"lat":95,"lon":0}` e com `?lat=91`),
    // entao o front tratava a mesma recusa por dois caminhos. O resto e falha
    // nossa ou do provedor e nao deve ser rotulado como "pedido invalido".
    if (error instanceof ContractFailure) {
      // So os caminhos dos campos: a coordenada nao entra no log.
      log.warn("Weather lookup rejected:", {
        campos: error.fields.map((f) => f.path),
      });
      return fail(error, req, {
        version: VERSAO_DO_CONTRATO,
        requestId: requestIdDe(req),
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
