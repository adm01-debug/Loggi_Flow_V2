/**
 * Etapa 074: endpoints internos que nao leem corpo.
 *
 * `nexus-auto-healing`, `accuracy-meta-monitor` e os `db-health-*` disparavam so
 * com a query string. Um body com `{ persist: false }` ou `{ preview: true }`
 * era ignorado em silencio — o chamador acreditava que a opcao valeu. Aqui o
 * body so passa se estiver ausente, vazio ou `{}`; qualquer chave vira 422 no
 * envelope unico `{code, message, fields[], version, requestId}` com
 * `fields[0].path: "body"`.
 */
import { erroDeContrato } from "./contracts/errors.ts";
import { VERSAO_PADRAO } from "./contracts/version.ts";
import { requestIdDe } from "./requestId.ts";

export async function recusarCorpoInesperado(
  req: Request,
  headers: Record<string, string>,
): Promise<Response | null> {
  if (req.method !== "POST" && req.method !== "PUT" && req.method !== "PATCH") {
    return null;
  }
  const bruto = await req.clone().text();
  if (bruto.trim() === "") return null;

  let corpo: unknown;
  try {
    corpo = JSON.parse(bruto);
  } catch {
    return json422(
      "corpo precisa ser um objeto JSON",
      "invalid_type",
      req,
      headers,
    );
  }
  if (corpo === null || corpo === undefined) return null;
  if (typeof corpo !== "object" || Array.isArray(corpo)) {
    return json422(
      "corpo precisa ser um objeto JSON",
      "invalid_type",
      req,
      headers,
    );
  }
  const chaves = Object.keys(corpo as Record<string, unknown>);
  if (chaves.length === 0) return null;
  return json422(
    `esta funcao nao aceita corpo: ${chaves.join(", ")}`,
    "unrecognized_keys",
    req,
    headers,
  );
}

function json422(
  mensagem: string,
  codigoDoCampo: string,
  req: Request,
  headers: Record<string, string>,
) {
  return new Response(
    JSON.stringify(
      erroDeContrato(
        "VALIDATION_FAILED",
        mensagem,
        { version: VERSAO_PADRAO, requestId: requestIdDe(req) },
        [{ path: "body", code: codigoDoCampo, message: mensagem }],
      ),
    ),
    {
      status: 422,
      headers: {
        ...headers,
        "Content-Type": "application/json; charset=utf-8",
        "X-Contract-Version": VERSAO_PADRAO,
      },
    },
  );
}
