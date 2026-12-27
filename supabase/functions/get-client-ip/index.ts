/**
 * IP publico de quem chamou, lido do header que a plataforma preenche.
 *
 * O navegador nao conhece o proprio IP publico: ate aqui a tela de regras por
 * IP consultava `api.ipify.org` (terceiro fora do nosso controle, dentro da
 * CSP) e mandava o valor no corpo de `new-device-alert` — qualquer um podia
 * informar outro IP chamando a function direto. O IP que vale e o do request
 * (etapa 146); esta function so devolve o que `ipDoRequest` ja le.
 *
 * Autenticada: e dado de seguranca, nao precisa ser anonimo.
 */
import { getCorsHeaders, corsResponse } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { ipDoRequest } from "../_shared/ipCliente.ts";

export const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return corsResponse(req);

  const headers = { ...getCorsHeaders(req), "Content-Type": "application/json" };
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response(JSON.stringify({ error: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { ...headers, Allow: "GET, HEAD, OPTIONS" },
    });
  }

  const auth = await requireUser(req, { aceitarAal1: true });
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "UNAUTHORIZED" }), {
      status: 401,
      headers,
    });
  }

  // Sem header reconhecivel devolve `null`, nunca o texto "unknown".
  return new Response(JSON.stringify({ ip: ipDoRequest(req) }), {
    status: 200,
    headers,
  });
};

if (import.meta.main) Deno.serve(handler);
