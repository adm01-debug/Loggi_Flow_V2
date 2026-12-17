import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireRole } from "../_shared/auth.ts";

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    // Executar protocolo e acao privilegiada: exige papel admin, nao apenas um
    // usuario valido. A RPC execute_nexus_protocol e SECURITY DEFINER e nao
    // confere papel nenhum, entao a checagem tem de estar aqui.
    // app_role so tem 'admin' e 'user' no banco oficial, logo 'admin' e o unico
    // papel elevado possivel. service_role (chamador interno) passa direto.
    const auth = await requireRole(req, ["admin"]);
    if (!auth.ok) {
      return new Response(
        JSON.stringify({
          error: auth.status === 403 ? "Forbidden" : "Unauthorized",
        }),
        {
          headers: { ...headers, "Content-Type": "application/json" },
          status: auth.status,
        },
      );
    }
    const user = { id: auth.claims.sub ?? null };

    const { vehicle_id, protocol_name } = await req.json();

    if (!vehicle_id || !protocol_name) {
      return new Response(
        JSON.stringify({ error: "vehicle_id and protocol_name are required" }),
        {
          headers: { ...headers, "Content-Type": "application/json" },
          status: 400,
        },
      );
    }

    // Call the DB function to record and "execute"
    const { data, error } = await supabase.rpc("execute_nexus_protocol", {
      vehicle_id,
      protocol_name,
    });

    if (error) {
      // O texto do PostgREST (tabela/coluna do schema interno) fica no log; a resposta e generica.
      log.error("[execute-protocol] Falha ao executar protocolo:", {
        protocol_name,
        code: error.code,
        message: error.message,
      });
      throw new Error("Falha ao executar protocolo");
    }

    return new Response(JSON.stringify(data), {
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (error) {
    // O erro do banco ja foi registrado no passo correspondente; aqui so sai a resposta generica.
    return internalErrorResponse(error, headers, "execute-protocol");
  }
};

if (import.meta.main) Deno.serve(handler);
