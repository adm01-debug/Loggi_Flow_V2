// `frete-final-apurar` — a ponte entre o diálogo da expedição e a RPC
// `public.loggi_apurar_frete_final`.
//
// Por que existe: medido no snapshot do banco ao vivo em 2026-12-17, a RPC tem
// EXECUTE só para `service_role`. Do navegador, com o papel `authenticated`, ela
// devolve `permission denied`. Antes desta function a RPC não tinha chamador
// nenhum e `entregas.valor_frete` nunca era escrito pelo app — todo relatório de
// custo lia coluna vazia.
//
// Autenticação: `requireRole(req, ["admin"])`. Apurar frete final muda o custo
// gravado da entrega e publica `frete_final.apurado` para o Champions (pelo
// trigger `eventos_loggi_frete_final`), então não é ação de usuário comum.
//
// A validação está em `_shared/freteFinal.ts`, com teste próprio. Aqui fica só o
// runtime.
import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireRole } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { decidirApuracao } from "../_shared/freteFinal.ts";

const json = (corpo: unknown, status: number, req: Request) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: {
      ...getCorsHeaders(req),
      "Content-Type": "application/json",
      // RFC 9110: 405 precisa dizer quais metodos existem, senao o cliente
      // (e o preflight do navegador) nao sabe o que tentar.
      ...(status === 405 ? { Allow: "POST, OPTIONS" } : {}),
    },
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

  const decisao = decidirApuracao(corpo);
  if (!decisao.ok) {
    return json({ success: false, error: decisao.erro }, 400, req);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const { data, error } = await supabase.rpc(
    decisao.chamada.rpc,
    decisao.chamada.args,
  );

  if (error) {
    log.error("[frete-final-apurar] RPC falhou", {
      entrega_id: decisao.chamada.args.p_entrega_id,
      erro: error.message,
    });
    return json({ success: false, error: "RPC_FALHOU" }, 500, req);
  }

  log.info("[frete-final-apurar] frete apurado", {
    entrega_id: decisao.chamada.args.p_entrega_id,
    resultado: data,
  });

  return json({ success: true, data: { resultado: data } }, 200, req);
};

if (import.meta.main) {
  Deno.serve(handler);
}
