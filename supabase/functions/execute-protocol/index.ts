import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireRole } from "../_shared/auth.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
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
    // Etapa 072: o corpo só era checado como "presente". `vehicle_id` é uuid
    // (vem de `anomaly.vehicle_id`); texto livre chegava à RPC do Nexus e o
    // erro só aparecia como "Falha ao executar protocolo".
    const bruto: unknown = await req.json().catch(() => null);

    // Quem recusa agora e o schema `v1` de `contract.ts`, sobre o corpo CRU e
    // depois do `requireRole` acima: quem nao prova papel admin recebe 401/403,
    // nao um 422 que confirmaria o formato esperado. O conjunto recusado e o
    // mesmo do antigo `validarProtocolo` (medido caso a caso em `contract.ts`);
    // o que muda e o envelope, que passa a ser o unico de `_shared/contracts`
    // (422 `VALIDATION_FAILED` com `fields[].path`, `version` e `requestId`) —
    // antes esta funcao montava um 422 proprio, sem version nem requestId.
    let pedido: { vehicle_id: string; protocol_name: string };
    try {
      pedido = validarCom(contratoDeEntrada, bruto);
    } catch (err) {
      const falha =
        err instanceof ContractFailure
          ? err
          : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }
    // O `.trim()` do schema normaliza: `protocol_name` sai daqui ja aparado, o
    // mesmo texto que `validarProtocolo` devolvia para a RPC.
    const { vehicle_id, protocol_name } = pedido;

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
