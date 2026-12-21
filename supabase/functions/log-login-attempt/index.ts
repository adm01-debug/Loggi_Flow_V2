import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log, redact } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { ipDoRequest } from "../_shared/ipCliente.ts";

interface LogAttemptRequest {
  email: string;
  ip_address?: string;
  user_agent?: string;
  success: boolean;
  failure_reason?: string;
}

export const handler = async (req: Request) => {
  const headers = getCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  // Validacao do corpo ANTES do limitador: o endpoint e legitimamente publico
  // (o front registra a tentativa antes de existir sessao), por isso o limite
  // segue na frente do insert em `login_attempts` — mas requisicao sem corpo
  // valido nao pode fazer o service_role gravar linha permanente em
  // `rate_limit_logs`. Antes daqui a funcao so exigia `email` presente e
  // repassava o resto direto ao insert: `success` e boolean NOT NULL, logo
  // objeto ou string virava erro do Postgres.
  const bruto: unknown = await req.json().catch(() => null);
  const corpo = bruto as Partial<LogAttemptRequest> | null;
  const email = typeof corpo?.email === "string" ? corpo.email.trim() : "";
  const success = corpo?.success;
  /** Campo opcional de texto: qualquer outro tipo vira null, nao erro de insert. */
  const texto = (valor: unknown): string | null =>
    typeof valor === "string" && valor.trim() !== "" ? valor : null;

  if (!email || typeof success !== "boolean") {
    return new Response(
      JSON.stringify({
        error: "email (string) and success (boolean) are required",
      }),
      {
        status: 400,
        headers: { ...headers, "Content-Type": "application/json" },
      },
    );
  }

  // Rate limit por IP (registro de tentativa de login: 30/min por IP). Esta funcao nao tinha limite nenhum, apesar de
  // `docs/SECURITY_AUDIT_REPORT.md` afirmar que as funcoes sensiveis tinham
  // (ficha docs/pendencias/07-09-rate-limiting.md). Versao `Safe`: se o limitador
  // nao alcancar `rate_limit_logs`, segue permitindo e registra — indisponibilidade
  // aqui machuca mais que excesso de chamada, e a auth da funcao continua valendo.
  const rateLimit = await checkRateLimitSafe(req, "log-login-attempt", {
    maxRequests: 30,
    windowMs: 60000,
  });
  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({
        error: "rate_limited",
        message: "Muitas requisicoes. Tente novamente em alguns instantes.",
      }),
      {
        status: 429,
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Retry-After": "60",
        },
      },
    );
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Create admin client
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    log.info(
      `Logging login attempt for: ${redact(email)}, success: ${success}`,
    );

    const { error } = await supabaseAdmin.from("login_attempts").insert({
      email,
      // IP dos headers, nao do corpo: o cliente escrevia o proprio IP aqui.
      ip_address: ipDoRequest(req),
      user_agent: texto(corpo?.user_agent),
      success,
      failure_reason: texto(corpo?.failure_reason),
    });

    if (error) {
      log.error("Error logging attempt:", error);
      throw error;
    }

    return new Response(JSON.stringify({ logged: true }), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    // A mensagem crua do Postgres nomeia tabela, coluna, restricao e policy de
    // RLS: fica no log, nao no corpo da resposta (padrao _shared/httpError.ts).
    return internalErrorResponse(error, headers, "log-login-attempt");
  }
};

if (import.meta.main) Deno.serve(handler);
