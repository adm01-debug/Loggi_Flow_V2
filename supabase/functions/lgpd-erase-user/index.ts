import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { log } from "../_shared/logger.ts";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ResultadoEliminacao =
  | { ok: true; userId: string }
  | { ok: false; campo: string; codigo: string; erro: string };

/**
 * `confirm` é literal `true`: string `"true"`, `1` ou `"sim"` NÃO valem. O
 * objetivo é que a chamada errada — copiar o corpo de outro lugar, script que
 * monta JSON por concatenação — pare antes de apagar o perfil de alguém.
 */
export function validarEliminacao(bruto: unknown): ResultadoEliminacao {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) {
    return { ok: false, campo: "body", codigo: "invalid_type", erro: "corpo precisa ser um objeto JSON" };
  }
  const corpo = bruto as Record<string, unknown>;

  if (typeof corpo.userId !== "string" || !UUID_PATTERN.test(corpo.userId)) {
    return { ok: false, campo: "userId", codigo: "invalid_uuid", erro: "userId precisa ser uuid" };
  }
  if (corpo.confirm !== true) {
    return {
      ok: false,
      campo: "confirm",
      codigo: "invalid_literal",
      erro: "confirm precisa ser o booleano true",
    };
  }
  return { ok: true, userId: corpo.userId };
}
// Etapa 022: corpo acima do teto sai 413 antes da credencial e de qualquer
// leitura; apagar titular nao pode comecar por um corpo de 1 MB.
const TETO_DE_CORPO = 256_000;

const metodoNaoPermitido = (corsHeaders: Record<string, string>) =>
  new Response(
    JSON.stringify({ code: "METHOD_NOT_ALLOWED", message: "Metodo nao permitido. Aceitos: POST." }),
    {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json", Allow: "POST" },
    },
  );

const corpoGrandeDemais = (corsHeaders: Record<string, string>) =>
  new Response(
    JSON.stringify({ code: "PAYLOAD_TOO_LARGE", message: "Corpo acima do limite." }),
    {
      status: 413,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") return metodoNaoPermitido(corsHeaders);
  const declarado = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(declarado) && declarado > TETO_DE_CORPO) {
    return corpoGrandeDemais(corsHeaders);
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // Verify caller is authenticated and has admin role
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const {
      data: { user: caller },
      error: authError,
    } = await supabaseClient.auth.getUser(authHeader.replace("Bearer ", ""));
    if (authError || !caller) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const { data: callerRoles } = await supabaseClient
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id);
    const isAdmin = callerRoles?.some(
      (r: { role: string }) => r.role === "admin",
    );
    if (!isAdmin) {
      return new Response(
        JSON.stringify({ error: "Forbidden: admin role required" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 403,
        },
      );
    }

    // Etapa 072: apagar dado do titular não tem desfazer. Antes, qualquer texto
    // "verdadeiro" em `userId` seguia adiante; e um corpo errado apagava o
    // perfil e só depois estourava. Agora exige uuid **e** `confirm: true`
    // — a confirmação explícita que a ficha pede, para nunca ser acidente.
    const bruto: unknown = await req.json().catch(() => null);
    const validado = validarEliminacao(bruto);
    if (!validado.ok) {
      return new Response(
        JSON.stringify({
          code: "VALIDATION_FAILED",
          message: validado.erro,
          fields: [{ path: validado.campo, code: validado.codigo, message: validado.erro }],
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 422,
        },
      );
    }
    const userId = validado.userId;

    // 1. Apagar dados PII
    const { error: profileError } = await supabaseClient
      .from("profiles")
      .delete()
      .eq("id", userId);

    if (profileError) {
      // O texto do PostgREST (tabela/chave estrangeira que guarda dado do titular) fica no log,
      // com o passo exato da rotina; a resposta não devolve nada disso.
      log.error("[lgpd-erase-user] Falha ao apagar perfil:", {
        step: "profiles.delete",
        code: profileError.code,
        message: profileError.message,
      });
      throw new Error("Falha ao apagar perfil");
    }

    // 2. Delete the auth user so they can no longer sign in.
    const { error: deleteAuthError } =
      await supabaseClient.auth.admin.deleteUser(userId);
    if (deleteAuthError) {
      log.error("[lgpd-erase-user] Falha ao apagar usuário de auth:", {
        step: "auth.users.delete",
        code: deleteAuthError.code,
        message: deleteAuthError.message,
      });
      throw new Error("Falha ao apagar usuário de auth");
    }

    // 3. Registrar no log de auditoria, conforme o schema real de `audit_logs`
    //    (action/table_name/record_id/...). O UPDATE antigo em `entregas` usava
    //    colunas inexistentes (cliente_nome/cliente_email/cliente_documento/
    //    user_id) e quebrava com 400 DEPOIS de apagar o perfil e ANTES de apagar
    //    o usuário de auth — o usuário ficava com o perfil sumido e o login vivo.
    //    Como `entregas` não tem vínculo real com o titular (só `cliente_id`),
    //    não há PII sua para anonimizar ali. Agora perfil e usuário de auth são
    //    apagados de verdade e a ação fica registrada no schema real.
    const { error: auditError } = await supabaseClient
      .from("audit_logs")
      .insert({
        action: "lgpd_erase",
        table_name: "auth.users",
        record_id: userId,
        user_id: caller.id,
        user_email: caller.email ?? null,
        new_data: {
          timestamp: new Date().toISOString(),
          status: "success",
          erased_by: caller.id,
        },
      });
    if (auditError) {
      log.error("[lgpd-erase-user] Falha ao registrar auditoria do apagamento:", {
        step: "audit_logs.insert",
        code: auditError.code,
        message: auditError.message,
      });
      throw new Error("Falha ao registrar auditoria do apagamento");
    }

    return new Response(
      JSON.stringify({ message: "User data erased/anonymized successfully" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (error) {
    // O erro do Postgres já foi registrado no passo correspondente; aqui só sai a resposta genérica.
    return internalErrorResponse(error, corsHeaders, "lgpd-erase-user");
  }
};

if (import.meta.main) Deno.serve(handler);
