import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireRole } from "../_shared/auth.ts";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PROTOCOL_NAME = 64;
const PROTOCOL_PATTERN = /^[A-Z][A-Z0-9_]{2,63}$/;

type ResultadoProtocolo =
  | { ok: true; pedido: { vehicle_id: string; protocol_name: string } }
  | { ok: false; campo: string; codigo: string; erro: string };

export function validarProtocolo(bruto: unknown): ResultadoProtocolo {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) {
    return { ok: false, campo: "body", codigo: "invalid_type", erro: "corpo precisa ser um objeto JSON" };
  }
  const corpo = bruto as Record<string, unknown>;

  if (typeof corpo.vehicle_id !== "string" || !UUID_PATTERN.test(corpo.vehicle_id)) {
    return {
      ok: false,
      campo: "vehicle_id",
      codigo: "invalid_uuid",
      erro: "vehicle_id precisa ser uuid",
    };
  }

  // O nome do protocolo vira argumento da RPC e chave de log: maiúsculo com
  // underscore é o formato usado (`REBOOT_OBD_GATEWAY`).
  const nome = typeof corpo.protocol_name === "string" ? corpo.protocol_name.trim() : "";
  if (nome.length === 0 || nome.length > MAX_PROTOCOL_NAME || !PROTOCOL_PATTERN.test(nome)) {
    return {
      ok: false,
      campo: "protocol_name",
      codigo: "invalid_format",
      erro: `protocol_name até ${MAX_PROTOCOL_NAME} caracteres, maiúsculo com underscore`,
    };
  }

  return {
    ok: true,
    pedido: { vehicle_id: corpo.vehicle_id, protocol_name: nome },
  };
}
// Etapa 022: corpo acima do teto sai 413 antes de qualquer leitura de negocio.
// Sem isso o corpo de 1 MB passava pela autenticacao e chegava ao banco.
const TETO_DE_CORPO = 256_000;

const metodoNaoPermitido = (headers: Record<string, string>) =>
  new Response(
    JSON.stringify({ code: "METHOD_NOT_ALLOWED", message: "Metodo nao permitido. Aceitos: POST." }),
    {
      status: 405,
      headers: { ...headers, "Content-Type": "application/json", Allow: "POST" },
    },
  );

const corpoGrandeDemais = (headers: Record<string, string>) =>
  new Response(
    JSON.stringify({ code: "PAYLOAD_TOO_LARGE", message: "Corpo acima do limite." }),
    {
      status: 413,
      headers: { ...headers, "Content-Type": "application/json" },
    },
  );

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "POST") return metodoNaoPermitido(headers);
  const declarado = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(declarado) && declarado > TETO_DE_CORPO) {
    return corpoGrandeDemais(headers);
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
    const user = { id: auth.claims.sub ?? null };

    // Etapa 072: o corpo só era checado como "presente". `vehicle_id` é uuid
    // (vem de `anomaly.vehicle_id`); texto livre chegava à RPC do Nexus e o
    // erro só aparecia como "Falha ao executar protocolo".
    const bruto: unknown = await req.json().catch(() => null);
    const validado = validarProtocolo(bruto);
    if (!validado.ok) {
      return new Response(
        JSON.stringify({
          code: "VALIDATION_FAILED",
          message: validado.erro,
          fields: [{ path: validado.campo, code: validado.codigo, message: validado.erro }],
        }),
        {
          // O catalogo mapeia VALIDATION_FAILED para 422; 400 contradizia o codigo.
          status: 422,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }
    const { vehicle_id, protocol_name } = validado.pedido;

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
