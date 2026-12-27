// Ficha 05-05 — notificação automática de status ao cliente final por WhatsApp.
// Chamada pelo trigger `entregas_notify_client_status` (migration 20261203230000)
// via pg_net a cada mudança de status de `entregas`. Lê o telefone em
// `clientes.contato_telefone`, confere a flag `whatsapp_notifications_enabled` e
// delega o envio para `whatsapp-notification` (um só lugar monta o texto da
// Evolution API). Nada sai sem telefone cadastrado e sem a flag ligada.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { log } from "../_shared/logger.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { telefoneValido } from "../_shared/telefone.ts";
import { marcoNaoAvisado } from "../_shared/marcosDoCliente.ts";
import { v1 as contratoDeEntrada, type Input } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";

const FLAG = "whatsapp_notifications_enabled";

/** O client real, para os helpers de leitura (etapa 165) terem tipo. */
type ClienteSupabase = SupabaseClient<any, "public", any>;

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

/** Duas ultimas fases registradas nos envios da entrega (atual e anterior). */
async function fasesDoEnvio(
  supabase: ClienteSupabase,
  entregaId: string,
  // `unknown` porque o contrato nao tipa `fase` (ver `contract.ts`): a funcao
  // sempre tratou o valor com `if (...)` + `String(...)`, nao como texto.
  faseInformada?: unknown,
): Promise<{ atual: string | null; anterior: string | null }> {
  if (faseInformada) {
    return { atual: String(faseInformada), anterior: null };
  }
  const { data: envios, error: erroEnvios } = await supabase
    .from("envios_transportadora")
    .select("id")
    .eq("entrega_id", entregaId)
    .is("deleted_at", null);
  if (erroEnvios) throw erroEnvios;
  const ids = (envios ?? []).map((linha) => linha.id);
  if (ids.length === 0) return { atual: null, anterior: null };

  const { data: eventos, error: erroEventos } = await supabase
    .from("eventos_rastreio")
    .select("fase")
    .in("envio_id", ids)
    .order("ocorrido_em", { ascending: false })
    .limit(5);
  if (erroEventos) throw erroEventos;

  const fases = (eventos ?? [])
    .map((linha) => linha.fase)
    .filter((fase): fase is string => Boolean(fase && String(fase).trim()));
  if (fases.length === 0) return { atual: null, anterior: null };
  return { atual: fases[0], anterior: fases[1] ?? null };
}

/** Marcos que ja sairam para esta entrega (`notificacoes_envio`). */
async function marcosJaAvisados(
  supabase: ClienteSupabase,
  entregaId: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("notificacoes_envio")
    .select("gatilho")
    .eq("entrega_id", entregaId)
    .like("gatilho", "marco-%");
  if (error) throw error;
  return (data ?? [])
    .map((linha) => String(linha.gatilho ?? "").replace(/^marco-/, ""))
    .filter((marco) => marco.length > 0);
}

// `handler` exportado para o teste poder chamar a função sem subir servidor
// (mesmo padrão de scheduled-reports/index.ts).
export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({
        success: false,
        error: "METHOD_NOT_ALLOWED",
        message: "Method not allowed",
      }),
      {
        status: 405,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          Allow: "POST, OPTIONS",
        },
      },
    );
  }

  if (!requireInternalSecret(req)) {
    const auth = await requireUser(req);
    if (!auth.ok || auth.claims.role !== "service_role") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "UNAUTHORIZED",
          message: "Unauthorized",
        }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
  }

  // O schema Zod de `contract.ts` e quem recusa, sobre o corpo CRU e DEPOIS da
  // auth acima: quem nao prova identidade recebe 401, nao um 422 que
  // confirmaria o formato esperado. A recusa antiga era o
  // `if (!entregaId)` deste mesmo bloco — um 400 `{error:"entrega_id required"}`
  // sem `version` nem `requestId` —, que ficou inalcancavel depois que o schema
  // passou a recusar o mesmo conjunto, e por isso saiu daqui. Esta funcao nao
  // tem rate limit nem adaptador de versao: a validacao e o primeiro gasto
  // depois da auth, antes de abrir client e consultar a flag.
  const bruto: unknown = await req.json().catch(() => null);
  let entrada: Input;
  try {
    entrada = validarCom(contratoDeEntrada, bruto);
  } catch (err) {
    const falha =
      err instanceof ContractFailure
        ? err
        : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
    return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
  }
  const entregaId = entrada.entrega_id;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  try {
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

    // Etapa 165: quando o envio chegou a um marco novo do cliente (coletado,
    // chegou na cidade, saiu para entrega, entregue), o aviso sai pelo texto do
    // marco em vez do status generico. A fase vem do corpo (webhook) ou do
    // ultimo evento de rastreio gravado; sem fase, o caminho antigo continua.
    let marco: string | null = null;
    try {
      const fases = await fasesDoEnvio(supabase, entregaId, entrada.fase);
      const avisados = await marcosJaAvisados(supabase, entregaId);
      marco = marcoNaoAvisado(fases.anterior, fases.atual, avisados);
    } catch (erroMarco) {
      // Ler o rastreio e consequencia, nao causa: falhou, cai no status atual.
      log.warn("notify-client-status: fase do envio indisponivel", {
        entregaId,
        error:
          erroMarco instanceof Error ? erroMarco.message : String(erroMarco),
      });
    }

    const envio = marco
      ? await invokeFunction("whatsapp-notification", {
          action: "send_status_marco",
          marco,
          phone: telefone,
          entrega_id: entregaId,
        })
      : await invokeFunction("whatsapp-notification", {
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

handler;

if (import.meta.main) Deno.serve(handler);
