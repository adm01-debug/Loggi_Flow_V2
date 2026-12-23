import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log, redact } from "../_shared/logger.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { requireUser } from "../_shared/auth.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { ipDoRequest } from "../_shared/ipCliente.ts";

interface NewDeviceAlertRequest {
  user_id: string;
  user_email: string;
  device_info: {
    browser: string;
    os: string;
    device_type: string;
    ip_address?: string;
    location?: string;
  };
  login_time: string;
}

// 254 e o limite de dominio (RFC 1035) + esquema e caminho: `location` e o par
// cidade/UF inteiro em varios chamadores; 120 recusava o valor legitimo.
const TEXTO_MAX = 254;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const IPV6 = /^[0-9a-f:]+$/i;

type ResultadoAlerta =
  | { ok: true; alerta: { device_info: NewDeviceAlertRequest["device_info"]; login_time: string } }
  | { ok: false; campo: string; codigo: string; erro: string };

function falhaAlerta(campo: string, codigo: string, erro: string): ResultadoAlerta {
  return { ok: false, campo, codigo, erro };
}

/**
 * Escapa o mínimo que fecha as saídas do texto em HTML: `<` e `>` já impedem
 * tag, e `&` impede entidade. Aspas porque `location` pode ir para atributo.
 */
export function escaparHtml(valor: string): string {
  return valor
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isIpValido(valor: string): boolean {
  if (IPV4.test(valor)) return valor.split(".").every((p) => Number(p) <= 255);
  return valor.includes(":") && IPV6.test(valor);
}

/**
 * Valida o alerta. `user_id` e `user_email` NÃO entram: saem das claims do JWT
 * (index.ts:64), nunca do corpo.
 */
export function validarAlerta(bruto: unknown): ResultadoAlerta {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) {
    return falhaAlerta("body", "invalid_type", "corpo precisa ser um objeto JSON");
  }
  const corpo = bruto as Record<string, unknown>;

  const info = corpo.device_info;
  if (info === null || typeof info !== "object" || Array.isArray(info)) {
    return falhaAlerta("device_info", "invalid_type", "device_info precisa ser objeto");
  }
  const d = info as Record<string, unknown>;

  for (const campo of ["browser", "os", "device_type"] as const) {
    const valor = d[campo];
    if (typeof valor !== "string" || valor.trim().length === 0 || valor.length > TEXTO_MAX) {
      return falhaAlerta(
        `device_info.${campo}`,
        "invalid_length",
        `${campo} precisa ter de 1 a ${TEXTO_MAX} caracteres`,
      );
    }
  }

  // `ip_address` pode faltar: o navegador nao sabe o proprio IP publico
  // (etapa 146) e o handler completa com o IP de quem fez o pedido.
  if (
    d.ip_address !== undefined &&
    d.ip_address !== null &&
    (typeof d.ip_address !== "string" || !isIpValido(d.ip_address))
  ) {
    return falhaAlerta(
      "device_info.ip_address",
      "invalid_format",
      "ip_address precisa ser IPv4 ou IPv6 válido",
    );
  }

  if (d.location !== undefined && d.location !== null) {
    if (typeof d.location !== "string" || d.location.length > TEXTO_MAX) {
      return falhaAlerta(
        "device_info.location",
        "invalid_length",
        `location até ${TEXTO_MAX} caracteres`,
      );
    }
  }

  const loginTime = corpo.login_time;
  if (
    typeof loginTime !== "string" ||
    Number.isNaN(Date.parse(loginTime)) ||
    loginTime.length > 40
  ) {
    return falhaAlerta(
      "login_time",
      "invalid_format",
      "login_time precisa ser data ISO válida",
    );
  }

  return {
    ok: true,
    alerta: {
      device_info: {
        browser: (d.browser as string).trim(),
        os: (d.os as string).trim(),
        device_type: (d.device_type as string).trim(),
        ip_address:
          typeof d.ip_address === "string" ? d.ip_address.trim() : undefined,
        location:
          typeof d.location === "string" && d.location.trim()
            ? (d.location as string).trim()
            : undefined,
      },
      login_time: loginTime,
    },
  };
}

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  // Auth antes do rate limit: o limitador escreve em `rate_limit_logs` com o
  // service_role, e quem nem passou pela auth nao pode gravar linha permanente
  // no banco.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json", ...headers },
    });
  }

  // Rate limit por IP (alerta de novo aparelho: 10/min por IP). Esta funcao nao tinha limite nenhum, apesar de
  // `docs/SECURITY_AUDIT_REPORT.md` afirmar que as funcoes sensiveis tinham
  // (ficha docs/pendencias/07-09-rate-limiting.md). Versao `Safe`: se o limitador
  // nao alcancar `rate_limit_logs`, segue permitindo e registra — indisponibilidade
  // aqui machuca mais que excesso de chamada, e a auth da funcao continua valendo.
  const rateLimit = await checkRateLimitSafe(req, "new-device-alert", {
    maxRequests: 10,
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
  const userId = auth.claims.sub ?? "";
  const userEmail = String(auth.claims.email ?? "");

  try {
    // Etapa 065: o corpo nunca foi validado e `device_info.*` era interpolado
    // direto no HTML do e-mail. `browser: "<a href=...>"` virava link dentro de
    // um e-mail nosso. Agora o corpo é conferido e cada valor sai escapado.
    const bruto: unknown = await req.json().catch(() => null);
    const validado = validarAlerta(bruto);
    if (!validado.ok) {
      return new Response(
        JSON.stringify({
          code: "VALIDATION_FAILED",
          message: validado.erro,
          fields: [{ path: validado.campo, code: validado.codigo }],
        }),
        {
          status: 422,
          headers: { "Content-Type": "application/json", ...headers },
        },
      );
    }
  // O IP de quem fez o pedido sai do header que a plataforma preenche — o
  // navegador nao tem como saber o proprio IP publico (etapa 146).
  const ipDoPedido = ipDoRequest(req);
  const alerta =
    !validado.alerta.device_info.ip_address && ipDoPedido
      ? {
          ...validado.alerta,
          device_info: {
            ...validado.alerta.device_info,
            ip_address: ipDoPedido,
          },
        }
      : validado.alerta;
  const { device_info: bruto_info, login_time } = alerta;
    const device_info = {
      browser: escaparHtml(bruto_info.browser),
      os: escaparHtml(bruto_info.os),
      device_type: escaparHtml(bruto_info.device_type),
      ip_address: escaparHtml(bruto_info.ip_address ?? "Desconhecido"),
      location: bruto_info.location ? escaparHtml(bruto_info.location) : undefined,
    };

    log.info(`Sending new device alert to ${redact(userEmail)}`);

    const formattedDate = new Date(login_time).toLocaleString("pt-BR", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: "America/Sao_Paulo",
    });

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY not configured");
    }

    // Send email using Resend REST API
    const emailResponse = await safeFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Segurança <seguranca@promobrindes.com.br>",
        to: [userEmail],
        subject: "🔔 Novo login detectado em sua conta",
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
            <table role="presentation" style="width: 100%; border-collapse: collapse;">
              <tr>
                <td align="center" style="padding: 40px 0;">
                  <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <!-- Header -->
                    <tr>
                      <td style="padding: 40px 40px 20px; text-align: center; background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); border-radius: 12px 12px 0 0;">
                        <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">
                          🔐 Alerta de Segurança
                        </h1>
                      </td>
                    </tr>
                    
                    <!-- Content -->
                    <tr>
                      <td style="padding: 30px 40px;">
                        <p style="margin: 0 0 20px; color: #374151; font-size: 16px; line-height: 1.6;">
                          Detectamos um novo login em sua conta a partir de um dispositivo que não reconhecemos.
                        </p>
                        
                        <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0;">
                          <p style="margin: 0; color: #92400e; font-size: 14px; font-weight: 500;">
                            ⚠️ Se você não reconhece esta atividade, recomendamos que altere sua senha imediatamente.
                          </p>
                        </div>
                        
                        <h2 style="margin: 30px 0 15px; color: #1f2937; font-size: 18px; font-weight: 600;">
                          Detalhes do Acesso
                        </h2>
                        
                        <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f9fafb; border-radius: 8px;">
                          <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #6b7280; font-size: 14px;">📅 Data/Hora:</span>
                            </td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #1f2937; font-size: 14px; font-weight: 500;">${formattedDate}</span>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #6b7280; font-size: 14px;">🌐 Navegador:</span>
                            </td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #1f2937; font-size: 14px; font-weight: 500;">${device_info.browser}</span>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #6b7280; font-size: 14px;">💻 Sistema:</span>
                            </td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #1f2937; font-size: 14px; font-weight: 500;">${device_info.os}</span>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #6b7280; font-size: 14px;">📱 Dispositivo:</span>
                            </td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #1f2937; font-size: 14px; font-weight: 500;">${device_info.device_type}</span>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding: 12px 16px;">
                              <span style="color: #6b7280; font-size: 14px;">🔗 Endereço IP:</span>
                            </td>
                            <td style="padding: 12px 16px;">
                              <span style="color: #1f2937; font-size: 14px; font-weight: 500;">${device_info.ip_address}</span>
                            </td>
                          </tr>
                        </table>
                        
                        <div style="margin-top: 30px; text-align: center;">
                          <p style="margin: 0 0 15px; color: #6b7280; font-size: 14px;">
                            Se foi você, pode ignorar este email.
                          </p>
                        </div>
                      </td>
                    </tr>
                    
                    <!-- Footer -->
                    <tr>
                      <td style="padding: 20px 40px 30px; text-align: center; border-top: 1px solid #e5e7eb;">
                        <p style="margin: 0; color: #9ca3af; font-size: 12px;">
                          Este é um email automático de segurança. Por favor, não responda.
                        </p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </body>
          </html>
        `,
      }),
    });

    const emailResult = await emailResponse.json().catch(() => ({}));
    // O Resend responde 4xx/5xx com corpo de erro: sem checar `ok` o log dizia
    // "enviado" e o security_event gravava email_sent: true mesmo quando nada
    // saiu, escondendo do usuário que o alerta de novo dispositivo falhou.
    const emailEnviado = emailResponse.ok;
    if (emailEnviado) {
      log.info("Email sent successfully:", emailResult);
    } else {
      log.error(
        `Resend recusou o alerta (HTTP ${emailResponse.status}):`,
        emailResult,
      );
    }

    // Log security event
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    await supabase.from("security_events").insert({
      user_id: userId,
      event_type: "new_device_login",
      severity: "warning",
      // Texto puro (não HTML): usa o valor cru validado, não o escapado.
      description:
        `Novo dispositivo detectado: ${bruto_info.browser} em ${bruto_info.os}`,
      ip_address: bruto_info.ip_address ?? null,
      metadata: {
        device_info,
        email_sent: emailEnviado,
        ...(emailEnviado ? {} : { email_erro_http: emailResponse.status }),
      },
    });

    return new Response(JSON.stringify({ success: emailEnviado, email_sent: emailEnviado, emailResult }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...headers },
    });
  } catch (error: any) {
    log.error("Error in new-device-alert function:", error);
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...headers },
    });
  }
};

handler;

if (import.meta.main) Deno.serve(handler);
