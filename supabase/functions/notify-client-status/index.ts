// Ficha 05-05 — notificação automática de status ao cliente final por WhatsApp.
// Chamada pelo trigger `entregas_notify_client_status` (migration 20261203230000)
// via pg_net a cada mudança de status de `entregas`. Lê o telefone em
// `clientes.contato_telefone`, confere a flag `whatsapp_notifications_enabled` e
// delega o envio para `whatsapp-notification` (um só lugar monta o texto da
// Evolution API). Nada sai sem telefone cadastrado e sem a flag ligada.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { log } from "../_shared/logger.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { telefoneValido } from "../_shared/telefone.ts";

const FLAG = "whatsapp_notifications_enabled";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ success: false, message: "Method not allowed" }),
      {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  if (!requireInternalSecret(req)) {
    const auth = await requireUser(req);
    if (!auth.ok || auth.claims.role !== "service_role") {
      return new Response(
        JSON.stringify({ success: false, message: "Unauthorized" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const body = await req.json().catch(() => ({}));
    const entregaId = body?.entrega_id;
    if (!entregaId) {
      return new Response(
        JSON.stringify({ success: false, error: "entrega_id required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const { data: flag } = await supabase
      .from("feature_flags")
      .select("is_enabled")
      .eq("key", FLAG)
      .maybeSingle();
    if (flag?.is_enabled !== true) {
      return new Response(
        JSON.stringify({
          success: true,
          skipped: "flag_desligada",
          flag: FLAG,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: entrega, error } = await supabase
      .from("entregas")
      .select("id, cliente_id, cliente:clientes(contato_telefone)")
      .eq("id", entregaId)
      .maybeSingle();
    if (error) throw error;

    // O embed pode voltar como objeto ou array, dependendo da relação.
    const clienteRaw = (entrega as { cliente?: unknown } | null)?.cliente;
    const cliente = Array.isArray(clienteRaw) ? clienteRaw[0] : clienteRaw;
    const telefone = (
      cliente as { contato_telefone?: string | null } | undefined
    )?.contato_telefone;

    if (!telefoneValido(telefone)) {
      return new Response(
        JSON.stringify({ success: true, skipped: "sem_telefone" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const envio = await invokeFunction("whatsapp-notification", {
      action: "send_status_update",
      phone: telefone,
      entrega_id: entregaId,
    });

    if (!envio.ok) {
      log.warn("notify-client-status: envio falhou", {
        entregaId,
        error: envio.error,
      });
      return new Response(
        JSON.stringify({
          success: false,
          error: "envio_falhou",
          detail: envio.error,
        }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({ success: true, sent: true, entrega_id: entregaId }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log.error("notify-client-status falhou", { error: msg });
    // O texto do erro fica no log; o cliente recebe so um codigo de correlacao,
    // porque a mensagem crua expoe detalhe interno (SQL, caminho, host).
    const erroId = crypto.randomUUID();
    return new Response(
      JSON.stringify({
        success: false,
        message: "INTERNAL_ERROR",
        erroId,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
