// Sonda de saúde do sistema (ficha docs/pendencias/07-13, item 1).
//
// Roda por cron, sem usuário: autenticação in-code por `x-internal-secret`
// (INTERNAL_FN_SECRET) ou Bearer service_role — mesmo padrão de
// db-health-snapshot e predict-delays-scheduled. É por isso que ela existe em
// vez de o cron chamar `health-check`: aquela exige usuário autenticado
// (supabase/functions/health-check/index.ts:12-18) e nunca serviria para cron.
//
// Mede banco, storage e auth DE VERDADE (chamada real, com teto de tempo) e
// grava status + latência por serviço em `public.system_heartbeat`, a tabela
// que o painel lê (src/components/dashboard/SystemHealthWidget.tsx:22-29).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { log } from "../_shared/logger.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { recusarCorpoInesperado } from "../_shared/corpoVazio.ts";
import {
  buildRows,
  CHECK_TIMEOUT_MS,
  measure,
  ProbeFailure,
  type ProbeOutcome,
} from "./probe.ts";

type SupabaseAdmin = ReturnType<typeof createClient<any, "public", "public">>;

/** Banco: SELECT real, não `SELECT 1` — passa por PostgREST, pool e RLS. */
function probeDatabase(admin: SupabaseAdmin): Promise<unknown> {
  return (async () => {
    const { error } = await admin.from("profiles").select("id").limit(1);
    if (error) throw new ProbeFailure("query_falhou");
    return true;
  })();
}

/** Storage: lista buckets pela API de storage. */
function probeStorage(admin: SupabaseAdmin): Promise<unknown> {
  return (async () => {
    const { error } = await admin.storage.listBuckets();
    if (error) throw new ProbeFailure("storage_falhou");
    return true;
  })();
}

/** Auth: endpoint oficial /auth/v1/health (não usa admin API). */
function probeAuth(supabaseUrl: string, anonKey: string): Promise<unknown> {
  return (async () => {
    const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: anonKey },
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    // Corpo consumido para não deixar a conexão pendurada.
    await res.text();
    if (!res.ok) throw new ProbeFailure(`auth_http_${res.status}`);
    return true;
  })();
}

/**
 * API pública (PostgREST): o caminho que o app do usuário usa de verdade, com a
 * anon key — diferente de `probeDatabase`, que fala com o Postgres por
 * service_role. A linha `api` já existia em `public.system_heartbeat` (carimbo
 * parado em 2026-11-19) e, sem esta sonda, o painel mostraria "1 sem medição
 * recente" para sempre depois que o cron entrasse.
 */
function probeApi(supabaseUrl: string, anonKey: string): Promise<unknown> {
  return (async () => {
    // A raiz `/rest/v1/` nao serve: ela passou a exigir secret key e devolve 401
    // ("Secret API key required") para a anon key — medido em 2026-12-03, com o app
    // funcionando (mesma anon key + select de tabela -> 200). O caminho real do
    // usuario e tabela com apikey, entao a sonda usa a mesma forma.
    const res = await fetch(
      `${supabaseUrl}/rest/v1/profiles?select=id&limit=1`,
      {
        headers: { apikey: anonKey },
        signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      },
    );
    await res.text();
    if (!res.ok) throw new ProbeFailure(`api_http_${res.status}`);
    return true;
  })();
}

async function autorizado(req: Request): Promise<boolean> {
  if (requireInternalSecret(req)) return true;
  const auth = await requireUser(req);
  return auth.ok && auth.claims.role === "service_role";
}

export const handler = async (req: Request): Promise<Response> => {
  // Instante de entrada no handler: e daqui que sai a latencia do RUNTIME de edge
  // functions, e so dela. Ver o comentario de `edgeFunctions` mais abaixo.
  const entradaNoHandler = Date.now();
  const corsHeaders = getCorsHeaders(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (!(await autorizado(req))) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  // Etapa 074/075: esta sonda nao le corpo. Body com chave (typo, campo de
  // versao antiga) era ignorado em silencio. O cron manda `{}`, que passa.
  const corpoRecusado = await recusarCorpoInesperado(req, corsHeaders);
  if (corpoRecusado) return corpoRecusado;

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

  // Sem URL/service_role não há como medir nem como gravar. Não grava nada:
  // linha inventada é pior que linha velha.
  if (!supabaseUrl || !serviceKey) {
    log.error("health-probe sem SUPABASE_URL/SERVICE_ROLE_KEY: nada medido");
    return json({ ok: false, error: "CONFIG_AUSENTE" }, 503);
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  // Fechado ANTES de sondar os outros servicos, de proposito (ver `edgeFunctions`).
  const latenciaDoRuntimeMs = Date.now() - entradaNoHandler;

  const [database, storage] = await Promise.all([
    measure(() => probeDatabase(admin)),
    measure(() => probeStorage(admin)),
  ]);
  // Sem anon key as checagens de auth e de API pública não podem ser feitas:
  // ficam sem medição (linha nenhuma), nunca como "ok".
  const [auth, api]: [ProbeOutcome | null, ProbeOutcome | null] = anonKey
    ? await Promise.all([
        measure(() => probeAuth(supabaseUrl, anonKey)),
        measure(() => probeApi(supabaseUrl, anonKey)),
      ])
    : [null, null];

  // A própria execução desta function é a medição do runtime de edge functions:
  // ela respondeu, logo o runtime está de pé. A latência é o custo DELA — entrada no
  // handler, CORS, autenticação, leitura de env e criação do cliente — fechada antes
  // das sondas.
  //
  // NÃO use aqui o tempo total da rodada: ele inclui banco, storage e auth, e então
  // storage lento jogaria `edge_functions` acima de DEGRADED_ABOVE_MS (probe.ts:16).
  // O painel acusaria o runtime de edge functions por lentidão de outro serviço —
  // alarme no serviço errado, num painel que o dono lê sem ser dev.
  const edgeFunctions: ProbeOutcome = {
    ok: true,
    latencyMs: latenciaDoRuntimeMs,
  };

  const { rows, skipped } = buildRows(
    {
      database,
      storage,
      auth,
      api,
      edge_functions: edgeFunctions,
    },
    new Date().toISOString(),
  );

  const { error: writeError } = await admin
    .from("system_heartbeat")
    .upsert(rows, { onConflict: "service_name" });

  if (writeError) {
    log.error("health-probe nao conseguiu gravar system_heartbeat", {
      code: writeError.code,
    });
    return json({ ok: false, error: "ESCRITA_FALHOU" }, 500);
  }

  const medido = Object.fromEntries(
    rows.map((r) => [
      r.service_name,
      { status: r.status, latency_ms: r.latency_ms },
    ]),
  );
  const degradados = rows.filter((r) => r.status !== "operational");
  if (degradados.length > 0) {
    log.warn("health-probe encontrou servico fora do normal", { medido });
  } else {
    log.info("health-probe ok", { medido, skipped });
  }

  return json({ ok: true, measured: medido, skipped, written: rows.length });
};

if (import.meta.main) Deno.serve(handler);
