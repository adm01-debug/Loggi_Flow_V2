/**
 * Etapa 074: endpoints internos que nao leem corpo.
 *
 * `nexus-auto-healing`, `accuracy-meta-monitor` e os `db-health-*` disparavam so
 * com a query string. Um body com `{ persist: false }` ou `{ preview: true }`
 * era ignorado em silencio — o chamador acreditava que a opcao valeu. Aqui o
 * body so passa se estiver ausente, vazio ou `{}`; qualquer chave vira 422 com
 * `field: "body"`, mesmo envelope de `validationErrorResponse` (etapa 103).
 */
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
    return json422("corpo precisa ser um objeto JSON", headers);
  }
  if (corpo === null || corpo === undefined) return null;
  if (typeof corpo !== "object" || Array.isArray(corpo)) {
    return json422("corpo precisa ser um objeto JSON", headers);
  }
  const chaves = Object.keys(corpo as Record<string, unknown>);
  if (chaves.length === 0) return null;
  return json422(
    `esta funcao nao aceita corpo: ${chaves.join(", ")}`,
    headers,
  );
}

function json422(mensagem: string, headers: Record<string, string>) {
  return new Response(
    JSON.stringify({
      error: "VALIDATION_FAILED",
      field: "body",
      message: mensagem,
    }),
    {
      status: 422,
      headers: { ...headers, "Content-Type": "application/json" },
    },
  );
}
