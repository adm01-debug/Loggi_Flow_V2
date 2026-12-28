import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { recusarCorpoInesperado } from "../_shared/corpoVazio.ts";
import { semDataReal } from "../_shared/dataEntregaReal.ts";

// trigger, não updated_at (que qualquer edição posterior do registro
// empurra pra frente). Sem linha de auditoria (registro de antes do
// trigger, ou status mudado fora do UPDATE normal), cai no updated_at
// como antes — pior fonte, mas melhor que nada.
//
// O cliente é criado sob demanda: no escopo do módulo, o `createClient`
// rodava no import e quebrava os testes que carregam a função sem env.
// (Etapa 111: `no-inner-declarations` exige a função fora do handler.)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let clienteAdmin: any;
function admin() {
  clienteAdmin ??= createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  return clienteAdmin;
}

async function dataRealDoStatus(
  tabela: "entregas" | "coletas",
  id: string,
  statusAlvo: string,
  fallback: string,
): Promise<{ data: string; fonte: "audit_logs" | "updated_at" }> {
  const { data } = await admin()
    .from("audit_logs")
    .select("created_at, new_data")
    .eq("table_name", tabela)
    .eq("record_id", id)
    .contains("changed_fields", ["status"])
    .order("created_at", { ascending: false })
    .limit(5);

  const linha = (data ?? []).find(
    (l: { new_data: unknown; created_at: string }) =>
      (l.new_data as { status?: string } | null)?.status === statusAlvo,
  );
  return linha
    ? { data: linha.created_at as string, fonte: "audit_logs" }
    : { data: fallback, fonte: "updated_at" };
}

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  // Esta função grava reparos. Só POST (app e pg_cron); GET não pode disparar
  // escrita, é o que qualquer varredura, prefetch ou link aberto manda.
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: {
        ...headers,
        "Content-Type": "application/json",
        // RFC 9110: o 405 precisa dizer quais metodos existem.
        Allow: "POST, OPTIONS",
      },
    });
  }

  // Ficha 07-06: sem isto, a chave publica (anon) bastava para disparar o
  // auto-reparo. Cron interno manda x-internal-secret; botão da UI manda a
  // sessão do usuário logado.
  if (!requireInternalSecret(req)) {
    const auth = await requireUser(req);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
  }

  // Etapa 074/075: estes endpoints nao leem corpo. Body com chave
  // (typo, campo de versao antiga) era ignorado em silencio.
  const corpoRecusado = await recusarCorpoInesperado(req, headers);
  if (corpoRecusado) return corpoRecusado;

  try {

    log.info("Starting Nexus Auto-Healing Protocol...");
    const start = Date.now();
    const repairs = [];

    // Busca em audit_logs (etapa 024, trigger em produção desde 2026-12-07) o
    // instante real em que o status virou `statusAlvo` — created_at do
    // 1. Repair: Entregas 'entregue' with no delivery date
    const { data: missingDates } = await admin()
      .from("entregas")
      .select("id, status, updated_at, observacoes")
      .eq("status", "entregue")
      .is("data_entrega_efetiva", null);

    if (missingDates && missingDates.length > 0) {
      for (const item of missingDates) {
        // A transportadora confirmou sem dizer quando: o vazio e a verdade.
        if (semDataReal(item.observacoes)) continue;
        const { data: dataEfetiva, fonte } = await dataRealDoStatus(
          "entregas",
          item.id,
          "entregue",
          item.updated_at,
        );
        // `updated_at` e a hora da ultima edicao, nao a da entrega.
        if (fonte === "updated_at") continue;
        await admin()
          .from("entregas")
          .update({ data_entrega_efetiva: dataEfetiva })
          .eq("id", item.id);

        repairs.push({
          type: "data_repair",
          entity: "entregas",
          id: item.id,
          fix: `Set data_entrega_efetiva from ${fonte}`,
        });
      }
    }

    // 2. Repair: Collections 'coletada' with no receipt date
    const { data: missingColDates } = await admin()
      .from("coletas")
      .select("id, status, updated_at")
      .eq("status", "coletada")
      .is("data_efetiva_coleta", null);

    if (missingColDates && missingColDates.length > 0) {
      for (const item of missingColDates) {
        const { data: dataEfetiva, fonte } = await dataRealDoStatus(
          "coletas",
          item.id,
          "coletada",
          item.updated_at,
        );
        await admin()
          .from("coletas")
          .update({ data_efetiva_coleta: dataEfetiva })
          .eq("id", item.id);

        repairs.push({
          type: "data_repair",
          entity: "coletas",
          id: item.id,
          fix: `Set data_efetiva_coleta from ${fonte}`,
        });
      }
    }

    // Nota (ficha 07-13, "dívida vizinha"): esta função já upou
    // system_heartbeat.database="operational" com a latência do próprio
    // reparo, sem medir nada — podia sobrescrever um "down"/"degraded" real
    // gravado pela sonda (health-probe, cron de 5 em 5 min) com um valor
    // otimista de mentira. Removido: quem mede heartbeat de verdade agora é
    // health-probe; auto-healing só repara dado de entrega/coleta.
    const latency = Date.now() - start;

    // 3. Log repairs if any
    if (repairs.length > 0) {
      await admin().from("system_integrity_logs").insert(
        repairs.map((r) => ({
          action_type: r.type,
          description: `Auto-reparo Nexus: ${r.fix}`,
          entity_affected: r.entity,
          severity: "low",
          metadata: { entity_id: r.id },
        })),
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        repairs_executed: repairs.length,
        latency_ms: latency,
        message:
          repairs.length > 0
            ? `${repairs.length} inconsistências reparadas.`
            : "Sistema 10/10: Nenhuma inconsistência detectada.",
      }),
      {
        headers: { ...headers, "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (error) {
    log.error("Auto-healing request failed:", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), {
      headers: { ...headers, "Content-Type": "application/json" },
      status: 400,
    });
  }
};

if (import.meta.main) Deno.serve(handler);
