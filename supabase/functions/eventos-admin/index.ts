// `eventos-admin` — a ponte entre a tela `/admin/barramento-eventos` e as RPCs de
// operação do barramento de eventos.
//
// Por que existe: `eventos_reenfileirar`, `eventos_reenviar_janela` e
// `eventos_reprocessar_entrada` só têm EXECUTE para `service_role`
// (docs/contexto/supabase/functions.md). Do navegador, com o papel
// `authenticated`, qualquer uma delas devolve `permission denied`. Sem esta
// function a fila da outbox só era destravada por SQL manual — nenhuma tela do
// produto tocava no barramento.
//
// Autenticação: `requireRole(req, ["admin"])` — reenviar evento para um destino
// externo é ação de operação, não de usuário comum.
//
// A decisão de qual RPC chamar está em `_shared/eventosAdmin.ts`, com teste
// próprio. Aqui fica só o runtime.
import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireRole } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { decidirChamada } from "../_shared/eventosAdmin.ts";

const json = (corpo: unknown, status: number, req: Request) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
  });

export const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  }
  if (req.method !== "POST") {
    return json({ success: false, error: "METHOD_NOT_ALLOWED" }, 405, req);
  }

  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) {
    return json(
      {
        success: false,
        error: auth.status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      },
      auth.status,
      req,
    );
  }

  let corpo: Record<string, unknown>;
  try {
    corpo = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ success: false, error: "JSON_INVALIDO" }, 400, req);
  }

  const decisao = decidirChamada(corpo);
  if (!decisao.ok) {
    return json({ success: false, error: decisao.erro }, 400, req);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data, error } = await supabase.rpc(
    decisao.chamada.rpc,
    decisao.chamada.args,
  );

  if (error) {
    log.error("[eventos-admin] RPC falhou", {
      rpc: decisao.chamada.rpc,
      erro: error.message,
    });
    return json({ success: false, error: "RPC_FALHOU" }, 500, req);
  }

  log.info("[eventos-admin] RPC executada", {
    rpc: decisao.chamada.rpc,
    resultado: data,
  });

  return json(
    { success: true, data: { rpc: decisao.chamada.rpc, resultado: data } },
    200,
    req,
  );
};

if (import.meta.main) {
  Deno.serve(handler);
}
