import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log, redact } from "../_shared/logger.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { allowedOrigins, getCorsHeaders } from "../_shared/cors.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { type Input, v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import { segundoFatorCumprido } from "../_shared/auth.ts";

// Curto de proposito: a tela do admin espera a resposta.
const SEND_EMAIL_TIMEOUT_MS = 5_000;

const ORIGEM_PADRAO = "https://loggi.gift.app.br";

/**
 * Origem do link de reset. `ALLOWED_ORIGINS` também libera localhost em dev;
 * `*` não vale aqui — destino de e-mail precisa ser concreto. Sem header
 * (chamada servidor a servidor) vale produção.
 */
export function origemDeReset(
  origemPedida: string | null,
  liberadas: string[] = allowedOrigins(),
): string {
  if (!origemPedida) return ORIGEM_PADRAO;
  const alvo = origemPedida.trim().replace(/\/+$/, "");
  const permitida = liberadas
    .map((o) => o.trim().replace(/\/+$/, ""))
    .find((o) => o !== "*" && o === alvo);
  return permitida ?? ORIGEM_PADRAO;
}

export const handler = async (req: Request) => {
  const headers = getCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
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

    // Verify the caller is an admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      log.error("No authorization header provided");
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user || !(await segundoFatorCumprido(token))) {
      log.error("Auth error:", { error: authError?.message ?? "unknown" });
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    // Check if user is admin
    const { data: roles, error: rolesError } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin");

    if (rolesError || !roles || roles.length === 0) {
      log.error("User is not an admin");
      return new Response(
        JSON.stringify({ error: "Forbidden - Admin access required" }),
        {
          status: 403,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // Rate limit por IP (pedido de redefinicao de senha: 5/min por IP). Esta funcao nao tinha limite nenhum, apesar de
    // `docs/SECURITY_AUDIT_REPORT.md` afirmar que as funcoes sensiveis tinham
    // (ficha docs/pendencias/07-09-rate-limiting.md). Versao `Safe`: se o limitador
    // nao alcancar `rate_limit_logs`, segue permitindo e registra — indisponibilidade
    // aqui machuca mais que excesso de chamada, e a auth da funcao continua valendo.
    //
    // Fica DEPOIS do guarda de admin: o limitador grava em `rate_limit_logs` com
    // o service_role, e quem nao e admin (ou nem tem token) nao pode gravar
    // linha permanente no banco. O que o limite protege e o envio de e-mail,
    // que so acontece daqui para baixo.
    const rateLimit = await checkRateLimitSafe(req, "send-password-reset", {
      maxRequests: 5,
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

    const bruto: unknown = await req.json();

    // Quem recusa agora e o schema Zod de `./contract.ts`, sobre o corpo CRU e
    // DEPOIS da auth, do papel de admin e do rate limit acima: quem nao prova
    // identidade recebe 401/403, nao um 422 que confirmaria o formato esperado.
    // O conjunto recusado e o mesmo do antigo `if (!requestId)` (medido valor a
    // valor em `contract.test.ts`); o que muda e o envelope, que passa a ser o
    // unico de `_shared/contracts` (422 `VALIDATION_FAILED` com `fields[].path`).
    let erroDeContrato: Error | undefined;
    let validado: Input | undefined;
    try {
      // `validarCom<unknown>` + cast (mesmo idioma de `webhook-status`):
      // `validarCom` tem um parametro de tipo so para entrada e saida, e este
      // schema TRANSFORMA (array de um elemento vira texto), entao os dois nao
      // coincidem e a inferencia direta nao compila.
      validado = validarCom<unknown>(contratoDeEntrada, bruto) as Input;
    } catch (err) {
      erroDeContrato = err as Error;
    }
    // `!validado` e inalcancavel quando nao houve erro (o `safeParse` de
    // `validarCom` devolve o objeto), mas a tipagem exige a guarda para
    // `requestId` abaixo nao ser `possibly undefined`.
    if (erroDeContrato || !validado) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure(
              "VALIDATION_FAILED",
              erroDeContrato?.message ?? "Payload invalido.",
            );
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }
    const requestId = validado.requestId;

    log.info(`Processing password reset request: ${requestId}`);

    // Get the request details
    const { data: resetRequest, error: fetchError } = await supabaseAdmin
      .from("password_reset_requests")
      .select("*")
      .eq("id", requestId)
      .single();

    if (fetchError || !resetRequest) {
      log.error("Error fetching request:", {
        error: fetchError?.message ?? "unknown",
      });
      return new Response(
        JSON.stringify({ error: "Reset request not found" }),
        {
          status: 404,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    if (resetRequest.status !== "pending") {
      return new Response(
        JSON.stringify({ error: "Request has already been processed" }),
        {
          status: 400,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // Etapa 066: o `Origin` vinha do cliente sem conferência. Um admin com
    // token válido mandava `Origin: https://site-do-atacante` e o e-mail de
    // reset — legítimo, do nosso domínio — levava o token de recuperação para
    // lá. Agora só origem da allowlist vira destino; fora dela, produção.
    const originPedida = req.headers.get("origin");
    const origin = origemDeReset(originPedida);
    if (originPedida && origin !== originPedida) {
      log.warn("Reset link: origem fora da allowlist descartada", {
        origem: originPedida.slice(0, 120),
      });
    }
    const redirectTo = `${origin}/reset-password`;

    log.info(
      `Generating password reset link for: ${redact(resetRequest.email)}`,
    );
    log.info(`Redirect URL: ${redirectTo}`);

    // generateLink só gera o link de recuperação — NÃO envia e-mail. O envio
    // real é feito abaixo, via a function interna resend-email (mesmo padrão
    // de accuracy-weekly-digest/index.ts).
    const { data: linkData, error: resetError } =
      await supabaseAdmin.auth.admin.generateLink({
        type: "recovery",
        email: resetRequest.email,
        options: {
          redirectTo: redirectTo,
        },
      });

    if (resetError || !linkData?.properties?.action_link) {
      log.error("Error generating reset link:", {
        error: resetError?.message ?? "unknown",
      });
      return new Response(
        JSON.stringify({
          error: `Failed to generate reset link: ${resetError?.message ?? "no action_link returned"}`,
        }),
        {
          status: 500,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    const actionLink = linkData.properties.action_link;

    log.info(`Sending password reset email to: ${redact(resetRequest.email)}`);
    const envio = await invokeFunction(
      "resend-email",
      {
        to: resetRequest.email,
        subject: "Redefinição de senha — Loggi Flow",
        html: `<p>Você solicitou a redefinição de senha da sua conta Loggi Flow.</p>
<p><a href="${actionLink}">Clique aqui para definir uma nova senha</a>.</p>
<p>Se você não solicitou isso, ignore este e-mail.</p>`,
      },
      { timeoutMs: SEND_EMAIL_TIMEOUT_MS },
    );

    // Falha no envio nao volta para a tela: seria oraculo de existencia de
    // conta e prenderia o admin. O motivo fica no log e o fluxo segue.
    if (!envio.ok) {
      log.error("Error sending reset email:", { reason: envio.reason });
    }

    // Update the request status
    const { error: updateError } = await supabaseAdmin
      .from("password_reset_requests")
      .update({
        status: "approved",
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.id,
      })
      .eq("id", requestId);

    if (updateError) {
      log.error("Error updating request status:", updateError);
    }

    log.info(`Password reset approved for request: ${requestId}`);

    return new Response(
      JSON.stringify({ success: true, message: "Password reset email sent" }),
      {
        status: 200,
        headers: { ...headers, "Content-Type": "application/json" },
      },
    );
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    log.error("Unexpected error:", { error: String(error) });
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
};

if (import.meta.main) Deno.serve(handler);
