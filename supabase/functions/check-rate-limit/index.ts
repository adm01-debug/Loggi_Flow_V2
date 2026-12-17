import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { log } from "../_shared/logger.ts";
import { requireUser } from "../_shared/auth.ts";

interface RateLimitRequest {
  ip_address: string;
  endpoint: string;
  user_id?: string;
}

// Rate limit configuration
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 100; // 100 requests per minute
const BLOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes block

// Namespace do ledger desta funcao dentro de `public.rate_limit_logs`.
//
// Esta funcao recebe `ip_address` e `endpoint` do CORPO da requisicao e grava
// `blocked=true` na MESMA tabela que `_shared/rateLimiter.ts` le para as 18
// funcoes que usam o limitador compartilhado (medido: grep
// `checkRateLimit(Safe)?\(` em supabase/functions/*/index.ts). Enquanto a
// contagem estava quebrada esse insert era codigo morto (0 linha `blocked` em
// 27.738, medido no banco oficial em 2026-12-02); com o bloqueio funcionando,
// qualquer usuario autenticado — `requireUser` aceita role `authenticated` de
// QUALQUER papel, e o unico chamador no front e o painel admin
// (src/hooks/security/useSecurityEvents.ts:110-117) — poderia mandar o IP de
// outra pessoa e o nome de um endpoint protegido e prende-la por
// BLOCK_DURATION_MS.
//
// Prefixar a chave isola o ledger: `_shared/rateLimiter.ts:66-68` e `:84-86`
// filtram `.eq("endpoint", endpoint)` com o slug cru que cada function passa
// ("push-send", "resend-email", ...), nunca com um valor prefixado — logo a
// linha gravada aqui nao e lida como bloqueio por nenhuma delas. Nenhum dos 18
// slugs tem ":" e nenhuma das 27.738 linhas historicas tambem (medido), entao o
// namespace nao colide com nada. A alternativa (ignorar o `ip_address` do corpo
// e usar o IP da conexao) nao fecharia: o unico IP disponivel vem de
// `x-forwarded-for`, a ponta que o cliente controla (ver a LIMITACAO CONHECIDA
// em _shared/rateLimiter.ts:26-35), e ainda quebraria o contrato da funcao.
const LEDGER_PREFIX = "check-rate-limit:";

export async function handler(req: Request): Promise<Response> {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Autenticacao obrigatoria: a funcao grava em rate_limit_logs e pode bloquear
  // IP. Sem checagem, qualquer um com a anon key publica (esta funcao nao esta em
  // supabase/config.toml) podia inflar a contagem de outro IP e provocar bloqueio.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { ip_address, endpoint, user_id }: RateLimitRequest =
      await req.json();

    if (!ip_address || !endpoint) {
      log.warn("ip_address and endpoint are required for rate limiting");
      return new Response(
        JSON.stringify({ error: "ip_address and endpoint are required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    log.info(`Rate limit check for IP: ${ip_address}, endpoint: ${endpoint}`);

    // Chave do ledger desta funcao (ver LEDGER_PREFIX). Todas as leituras e
    // escritas em `rate_limit_logs` abaixo usam esta chave, nunca o `endpoint`
    // cru do corpo.
    const chaveLedger = `${LEDGER_PREFIX}${endpoint}`;

    const agora = Date.now();
    // Limite inferior da janela: a contagem abaixo so olha o que entrou nos
    // ultimos RATE_LIMIT_WINDOW_MS.
    const windowStart = new Date(agora - RATE_LIMIT_WINDOW_MS).toISOString();
    // Instante desta requisicao — e o que vai para a coluna `window_start`.
    // Gravar ali o limite inferior (como era antes) fazia o filtro
    // `.gte("window_start", windowStart)` da contagem significar "instante da
    // linha >= agora": casava so no mesmo milissegundo, a contagem dava 0 em
    // toda chamada e `requestCount` nunca passava de 1. Esta segunda porta de
    // rate limit era inerte pelo mesmo motivo que a de _shared/rateLimiter.ts.
    const requestAt = new Date(agora).toISOString();

    // Bloqueio em vigor — por IP **e endpoint**. Sem o filtro de endpoint esta
    // consulta le as linhas `blocked=true` de QUALQUER endpoint, inclusive as
    // que _shared/rateLimiter.ts grava para as suas 19 funcoes: estourar um
    // endpoint derrubava o IP em todos os outros por BLOCK_DURATION_MS.
    const { data: existingBlock } = await supabaseAdmin
      .from("rate_limit_logs")
      .select("*")
      .eq("ip_address", ip_address)
      .eq("endpoint", chaveLedger)
      .eq("blocked", true)
      .gte("created_at", new Date(agora - BLOCK_DURATION_MS).toISOString())
      .limit(1);

    if (existingBlock && existingBlock.length > 0) {
      // Sem gravar linha nova: a tentativa recusada gravava outro
      // `blocked=true` com `created_at` = agora, o que empurrava para frente a
      // janela de BLOCK_DURATION_MS lida acima e tornava o bloqueio perpetuo
      // enquanto o cliente insistisse. O registro da tentativa fica no log.
      log.warn(`IP ${ip_address} is already blocked`, { endpoint });

      return new Response(
        JSON.stringify({
          allowed: false,
          blocked: true,
          message: "IP temporariamente bloqueado por excesso de requisições",
          retry_after: BLOCK_DURATION_MS / 1000,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Count requests in current window
    const { data: recentRequests, error: countError } = await supabaseAdmin
      .from("rate_limit_logs")
      .select("id")
      .eq("ip_address", ip_address)
      .eq("endpoint", chaveLedger)
      .gte("window_start", windowStart);

    if (countError) {
      log.error("Error counting requests", { error: countError.message });
      throw countError;
    }

    const requestCount = (recentRequests?.length || 0) + 1;

    if (requestCount > MAX_REQUESTS_PER_WINDOW) {
      log.error(`Rate limit exceeded for IP: ${ip_address}`, {
        endpoint,
        count: requestCount,
      });

      // Block the IP
      const { error: erroBloqueio } = await supabaseAdmin
        .from("rate_limit_logs")
        .insert([
          {
            ip_address,
            endpoint: chaveLedger,
            user_id: user_id || null,
            request_count: requestCount,
            blocked: true,
            window_start: requestAt,
          },
        ]);

      // E esta linha que a consulta de bloqueio (`:104-111`) le para recusar as
      // chamadas seguintes. Falhando calada (RLS, coluna, tabela), o 429 sai
      // uma vez e o bloqueio nunca existe. Registra e segue: o limitador e
      // fail-open de proposito — `.insert()` nao lanca e o resultado era
      // descartado, a mesma guarda que `_shared/rateLimiter.ts:117-121` ganhou.
      if (erroBloqueio) {
        log.warn("Falha ao gravar bloqueio em rate_limit_logs", {
          endpoint: chaveLedger,
          error: erroBloqueio.message,
        });
      }

      // Log security event
      await supabaseAdmin.from("security_events").insert([
        {
          user_id: user_id || null,
          event_type: "rate_limit_exceeded",
          severity: "critical",
          description: `IP ${ip_address} excedeu o limite de requisições em ${endpoint}`,
          ip_address,
          metadata: { endpoint, count: requestCount },
        },
      ]);

      return new Response(
        JSON.stringify({
          allowed: false,
          blocked: true,
          message:
            "Limite de requisições excedido. IP bloqueado temporariamente.",
          retry_after: BLOCK_DURATION_MS / 1000,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Log successful attempt
    const { error: erroRegistro } = await supabaseAdmin
      .from("rate_limit_logs")
      .insert([
        {
          ip_address,
          endpoint: chaveLedger,
          user_id: user_id || null,
          request_count: requestCount,
          blocked: false,
          window_start: requestAt,
        },
      ]);

    // Todo o limite depende desta linha existir: e ela que a chamada seguinte
    // conta (`:135-140`). Se a escrita falhar em silencio a contagem nunca
    // sobe, `requestCount` fica em 1 e o limitador volta a nao limitar — o
    // mesmo sintoma que a contagem quebrada produziu por meses, agora sem
    // rastro nenhum. Registra e segue, sem derrubar a requisicao.
    if (erroRegistro) {
      log.warn("Falha ao registrar tentativa em rate_limit_logs", {
        endpoint: chaveLedger,
        error: erroRegistro.message,
      });
    }

    return new Response(
      JSON.stringify({ allowed: true, current_count: requestCount }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    log.error("Rate limit function error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}

serve(handler);
