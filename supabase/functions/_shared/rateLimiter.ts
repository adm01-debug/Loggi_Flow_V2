import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log } from "./logger.ts";

interface RateLimitConfig {
  windowMs?: number;
  maxRequests?: number;
  blockDurationMs?: number;
}

const DEFAULT_CONFIG: Required<RateLimitConfig> = {
  windowMs: 60_000, // 1 minute
  maxRequests: 60, // 60 req/min
  blockDurationMs: 15 * 60_000, // 15 min block
};

/**
 * Lightweight inline rate limiter that checks the rate_limit_logs table.
 * Returns { allowed, remaining } or throws on block.
 */
export async function checkRateLimit(
  req: Request,
  endpoint: string,
  config?: RateLimitConfig,
): Promise<{
  allowed: boolean;
  remaining: number;
  message?: string;
  retryAfter?: number;
}> {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  // LIMITACAO CONHECIDA, de proposito nao mexida: `x-forwarded-for` e a ponta da
  // cadeia que o cliente controla. Quem rotaciona o header foge da contagem, e
  // quem copia o IP de outro pode prende-lo nos `blockDurationMs` deste
  // endpoint. Nao ha, nesta plataforma, header de IP cuja garantia esteja
  // documentada (nenhuma function do repo usa outro; `log-security-event`
  // repete este mesmo par de headers). Ler o ULTIMO elemento do XFF em vez do
  // primeiro so defende se a plataforma acrescentar o IP real no fim e nada
  // depois dele — nao medido aqui; se ela acrescentar um hop interno, todos os
  // clientes caem num unico balde e um IP qualquer bloqueia a function inteira.
  // Trocar sem medir trocaria um furo por uma quebra, entao fica como esta.
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const agora = Date.now();
  // Limite inferior da janela: a contagem abaixo so olha o que entrou nos
  // ultimos `windowMs`.
  const windowStart = new Date(agora - cfg.windowMs).toISOString();
  // Instante desta requisicao — e o que vai para a coluna `window_start`.
  // Gravar ali o limite inferior (como era antes) fazia o filtro
  // `.gte("window_start", windowStart)` significar "instante da linha >= agora":
  // casava so no mesmo milissegundo, a contagem dava 0 em toda chamada e
  // `requestCount` nunca passava de 1. Medido no banco oficial em 2026-12-02:
  // 27.682 linhas desde 2026-09-03, max(request_count)=1, zero linha com
  // `blocked` — nenhum 429 saiu em 3 meses.
  const requestAt = new Date(agora).toISOString();

  // Bloqueio em vigor — por IP **e endpoint**. Sem o filtro de endpoint o
  // bloqueio era global: estourar um endpoint derrubava o IP em todos os
  // outros por `blockDurationMs`.
  //
  // CONTRATO: `endpoint` aqui e sempre o slug cru da function ("push-send",
  // "resend-email", ...). `check-rate-limit` grava na MESMA tabela com o
  // `ip_address` e o `endpoint` que vem do CORPO da requisicao, e por isso
  // prefixa a chave dele com "check-rate-limit:" — assim nenhuma linha que
  // qualquer usuario autenticado consiga mandar gravar la e lida como bloqueio
  // aqui. Nao passe um slug com ":" nem leia sem o filtro de endpoint.
  const { data: blocked } = await supabase
    .from("rate_limit_logs")
    .select("id")
    .eq("ip_address", ip)
    .eq("endpoint", endpoint)
    .eq("blocked", true)
    .gte("created_at", new Date(agora - cfg.blockDurationMs).toISOString())
    .limit(1);

  if (blocked && blocked.length > 0) {
    return {
      allowed: false,
      remaining: 0,
      message: "IP temporariamente bloqueado por excesso de requisições.",
      retryAfter: Math.ceil(cfg.blockDurationMs / 1000),
    };
  }

  // Count recent requests
  const { count } = await supabase
    .from("rate_limit_logs")
    .select("id", { count: "exact", head: true })
    .eq("ip_address", ip)
    .eq("endpoint", endpoint)
    .gte("window_start", windowStart);

  const requestCount = (count || 0) + 1;
  const isBlocked = requestCount > cfg.maxRequests;

  // Log
  const { error: erroRegistro } = await supabase
    .from("rate_limit_logs")
    .insert([
      {
        ip_address: ip,
        endpoint,
        request_count: requestCount,
        blocked: isBlocked,
        window_start: requestAt,
      },
    ]);

  // Todo o limitador depende desta linha existir: e ela que a chamada seguinte
  // conta. Se a escrita falhar (RLS, coluna, tabela cheia) a contagem volta a
  // zero e o limitador para de limitar — exatamente o sintoma dos 3 meses, e
  // sem rastro, porque o `.insert()` nao lanca e o resultado era descartado.
  // Registra e segue: derrubar a requisicao aqui contrariaria o fail-open que
  // `checkRateLimitSafe` existe para garantir.
  if (erroRegistro) {
    log.warn(`${endpoint}: falha ao registrar em rate_limit_logs`, {
      error: erroRegistro.message,
    });
  }

  return {
    allowed: !isBlocked,
    remaining: Math.max(0, cfg.maxRequests - requestCount),
    message: isBlocked
      ? "Limite de requisições excedido. IP bloqueado temporariamente."
      : undefined,
    retryAfter: isBlocked ? Math.ceil(cfg.windowMs / 1000) : undefined,
  };
}

/**
 * `checkRateLimit` que **falha permitindo**, com aviso no log.
 *
 * O limitador depende de alcançar `rate_limit_logs`. Quando não alcança, o
 * `checkRateLimit` lança — e quem chamava dentro de um `try` devolvia **500 para
 * toda requisição** (era o caso do `push-send`: nenhuma notificação saía por
 * falha do limitador). Sem alcançar a tabela ele não sabe a contagem; bloquear
 * tudo é pior que seguir e registrar, porque a autenticação continua valendo.
 *
 * Use esta versão em função cuja indisponibilidade machuca mais que o excesso de
 * chamada. Ficha: docs/pendencias/07-09-rate-limiting.md
 */
export async function checkRateLimitSafe(
  req: Request,
  endpoint: string,
  config?: RateLimitConfig,
): Promise<{
  allowed: boolean;
  remaining: number;
  message?: string;
  /** Segundos ate a liberacao; repassado ao `Retry-After` (etapa 029). */
  retryAfter?: number;
}> {
  try {
    return await checkRateLimit(req, endpoint, config);
  } catch (err) {
    log.warn(`${endpoint}: rate limiter indisponivel, seguindo sem limitar`, {
      error: err instanceof Error ? err.message : String(err),
    });
    return { allowed: true, remaining: 0 };
  }
}
