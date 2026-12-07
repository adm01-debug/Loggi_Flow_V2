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

/** Só o que a trilha usa, para não depender dos genéricos do supabase-js. */
interface ClienteTrilha {
  from(table: string): {
    insert(row: Record<string, unknown>): PromiseLike<{
      error: { message: string } | null;
    }>;
  };
}

/**
 * Ficha 05-05: antes, o aviso que NAO saiu so existia no log da function, que
 * ninguem da operacao abre. `audit_logs` ja e a trilha lida pela tela de Audit
 * Trail (src/pages/AuditTrail.tsx) e o envio bem-sucedido ja grava la
 * (whatsapp-notification/index.ts:339), entao o que falhou passa a aparecer no
 * mesmo lugar do que deu certo.
 *
 * O telefone fica de fora de proposito: `record_id` com a entrega basta para
 * chegar ao cliente, e dado pessoal nao precisa entrar na trilha.
 *
 * `flag_desligada` tambem fica de fora: a flag e um estado global e proposital,
 * visivel na tela de feature flags; gravar uma linha por mudanca de status de
 * cada entrega enquanto ela estiver desligada entupiria a trilha sem dizer nada
 * novo.
 */
async function registrarAvisoNaoEnviado(
  supabase: ClienteTrilha,
  entregaId: string,
  action: "AVISO_NAO_ENVIADO" | "AVISO_FALHOU",
  detalhe: Record<string, unknown>,
): Promise<void> {
  const { error } = await supabase.from("audit_logs").insert({
    table_name: "whatsapp_notification",
    record_id: entregaId,
    action,
    new_data: detalhe,
  });
  // A trilha e consequencia, nao causa: falhar aqui nao pode mudar a resposta.
  if (error) {
    log.warn("notify-client-status: trilha nao gravada", {
      entregaId,
      action,
      error: error.message,
    });
  }
}

// `handler` exportado para o teste poder chamar a função sem subir servidor
// (mesmo padrão de scheduled-reports/index.ts).
export const handler = async (req: Request): Promise<Response> => {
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
      await registrarAvisoNaoEnviado(supabase, entregaId, "AVISO_NAO_ENVIADO", {
        motivo: "sem_telefone",
      });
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
      await registrarAvisoNaoEnviado(supabase, entregaId, "AVISO_FALHOU", {
        motivo: "envio_falhou",
        causa: envio.reason,
        status: envio.status ?? null,
        // Recorte curto: a mensagem crua pode trazer caminho e host da chamada.
        detalhe: String(envio.error).slice(0, 300),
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
};

serve(handler);
