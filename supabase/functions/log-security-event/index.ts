import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log } from "../_shared/logger.ts";
import {
  requireInternalSecret,
  requireRole,
  requireUser,
} from "../_shared/auth.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { isSecretConfigured } from "../_shared/secretConfig.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";

interface SecurityEventRequest {
  user_id?: string;
  event_type: string;
  severity?: "info" | "warning" | "critical";
  description: string;
  ip_address?: string;
  user_agent?: string;
  metadata?: Record<string, unknown>;
}

const EVENT_TYPE_PATTERN = /^[a-z][a-z0-9_]{1,63}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_DESCRIPTION = 2_000;
const MAX_METADATA_BYTES = 8_192;
const MAX_USER_AGENT = 512;
const MAX_IP = 45;
const SEVERIDADES = ["info", "warning", "critical"] as const;

type ResultadoValidacao =
  | { ok: true; event: SecurityEventRequest }
  | { ok: false; campo: string; codigo: string; erro: string };

function falha(campo: string, codigo: string, erro: string): ResultadoValidacao {
  return { ok: false, campo, codigo, erro };
}

function texto(valor: unknown): string | null {
  return typeof valor === "string" ? valor : null;
}

/**
 * O `event_type` NÃO é enum fixo: não há check na tabela e a UI manda rótulos
 * novos sem deploy da função. O que se cobra é o formato — minúsculo com
 * underscores — porque é o que mantém a coluna grepável e o alerta legível.
 */
export function validarEvento(bruto: unknown): ResultadoValidacao {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) {
    return falha("body", "invalid_type", "corpo precisa ser um objeto JSON");
  }
  const corpo = bruto as Record<string, unknown>;

  const eventType = texto(corpo.event_type)?.trim() ?? "";
  if (!EVENT_TYPE_PATTERN.test(eventType)) {
    return falha(
      "event_type",
      "invalid_format",
      "event_type precisa ter de 2 a 64 caracteres, minúsculo, letras/números/underscore",
    );
  }

  const description = texto(corpo.description)?.trim() ?? "";
  if (description.length === 0 || description.length > MAX_DESCRIPTION) {
    return falha(
      "description",
      "invalid_length",
      `description precisa ter de 1 a ${MAX_DESCRIPTION} caracteres`,
    );
  }

  let severity: SecurityEventRequest["severity"] = "info";
  if (corpo.severity !== undefined && corpo.severity !== null) {
    const s = texto(corpo.severity);
    if (!s || !(SEVERIDADES as readonly string[]).includes(s)) {
      return falha(
        "severity",
        "invalid_enum",
        `severity precisa ser uma de: ${SEVERIDADES.join(", ")}`,
      );
    }
    severity = s as SecurityEventRequest["severity"];
  }

  if (corpo.user_id !== undefined && corpo.user_id !== null) {
    const id = texto(corpo.user_id);
    if (!id || !UUID_PATTERN.test(id)) {
      return falha("user_id", "invalid_uuid", "user_id precisa ser uuid");
    }
  }

  if (corpo.ip_address !== undefined && corpo.ip_address !== null) {
    const ip = texto(corpo.ip_address);
    if (!ip || ip.length > MAX_IP) {
      return falha("ip_address", "invalid_length", "ip_address inválido");
    }
  }

  if (corpo.user_agent !== undefined && corpo.user_agent !== null) {
    const ua = texto(corpo.user_agent);
    if (!ua || ua.length > MAX_USER_AGENT) {
      return falha(
        "user_agent",
        "invalid_length",
        `user_agent até ${MAX_USER_AGENT} caracteres`,
      );
    }
  }

  let metadata: Record<string, unknown> = {};
  if (corpo.metadata !== undefined && corpo.metadata !== null) {
    if (typeof corpo.metadata !== "object" || Array.isArray(corpo.metadata)) {
      return falha("metadata", "invalid_type", "metadata precisa ser objeto");
    }
    const serializado = JSON.stringify(corpo.metadata);
    if (serializado.length > MAX_METADATA_BYTES) {
      return falha(
        "metadata",
        "too_large",
        `metadata até ${MAX_METADATA_BYTES} bytes serializados`,
      );
    }
    metadata = corpo.metadata as Record<string, unknown>;
  }

  return {
    ok: true,
    event: {
      event_type: eventType,
      description,
      severity,
      user_id: texto(corpo.user_id) ?? undefined,
      ip_address: texto(corpo.ip_address) ?? undefined,
      user_agent: texto(corpo.user_agent) ?? undefined,
      metadata,
    },
  };
}

export const handler = async (req: Request) => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  try {
    const rl = await checkRateLimit(req, "log-security-event", {
      maxRequests: 60,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Retry-After": "60",
        },
      });
    }

    const auth = await requireUser(req, { aceitarAal1: true });
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Etapa 067: o corpo entrava sem forma definida. Um `event_type` de 2 MB,
    // `metadata` com objeto aninhado enorme ou `severity` inventada viravam
    // linha em `security_events` (e, no critical, e-mail para o dono).
    const bruto = await req.json().catch(() => null);
    const validado = validarEvento(bruto);
    if (!validado.ok) {
      return new Response(
        JSON.stringify({
          code: "VALIDATION_FAILED",
          message: validado.erro,
          fields: [{ path: validado.campo, code: validado.codigo }],
        }),
        {
          status: 422,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }
    const event: SecurityEventRequest = validado.event;

    // Usuário autenticado só registra eventos em nome próprio: sobrescreve o
    // user_id do payload com o sub do token para impedir falsificação.
    if (auth.claims.role === "authenticated") {
      event.user_id = auth.claims.sub;
    }

    if (!event.event_type || !event.description) {
      return new Response(
        JSON.stringify({ error: "event_type and description are required" }),
        {
          status: 400,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // SEG-06 (ficha H2): `critical` e o unico nivel que dispara e-mail e Slack
    // para o dono. A severidade pedida pelo cliente so pode rebaixar: para
    // gravar `critical` o chamador precisa ser admin ou chamada interna com
    // x-internal-secret. Sem isso qualquer usuario logado inunda o alerta.
    const severidadePedida = event.severity;
    let severity: "info" | "warning" | "critical" =
      severidadePedida === "warning" || severidadePedida === "critical"
        ? severidadePedida
        : "info";
    if (severity === "critical") {
      const podeAlertar =
        requireInternalSecret(req) || (await requireRole(req, ["admin"])).ok;
      if (!podeAlertar) {
        severity = "warning";
        log.warn(
          "Severidade critical rebaixada para warning: chamador nao e admin",
          {
            event_type: event.event_type,
          },
        );
      }
    }

    // Get IP from request headers if not provided
    const ipAddress =
      event.ip_address ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;

    const userAgent = event.user_agent || req.headers.get("user-agent") || null;

    log.info(
      `Logging security event: ${event.event_type} - ${event.description}`,
    );

    const { data, error } = await supabaseAdmin
      .from("security_events")
      .insert([
        {
          user_id: event.user_id || null,
          event_type: event.event_type,
          severity,
          description: event.description,
          ip_address: ipAddress,
          user_agent: userAgent,
          metadata: event.metadata || {},
        },
      ])
      .select()
      .single();

    if (error) {
      log.error("Error logging security event:", { error: String(error) });
      throw error;
    }

    // P24: send real alert on critical events via Resend + Slack webhook
    if (severity === "critical") {
      log.warn("CRITICAL SECURITY EVENT:", { description: event.description });
      const resendKey = Deno.env.get("RESEND_API_KEY");
      const alertEmail = Deno.env.get("SECURITY_ALERT_EMAIL");
      const slackWebhook = Deno.env.get("SECURITY_SLACK_WEBHOOK_URL");

      const alertPayload = {
        subject: `🚨 [${event.event_type}] Security Alert`,
        body: `${event.description}\nIP: ${ipAddress ?? "n/a"}\nUser: ${event.user_id ?? "anon"}\nUA: ${userAgent ?? "n/a"}`,
      };

      const tasks: { canal: string; envio: Promise<Response> }[] = [];
      if (resendKey && alertEmail) {
        tasks.push({
          canal: "resend",
          envio: safeFetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              // Mesmo remetente do `new-device-alert`, a outra function de
              // alerta de seguranca: e um dominio que a empresa tem e que o
              // Resend aceita. O anterior (`security@logiflow.app`) era ficticio,
              // entao o Resend recusava e o alerta critico nao saia.
              from: "Segurança <seguranca@promobrindes.com.br>",
              to: [alertEmail],
              subject: alertPayload.subject,
              text: alertPayload.body,
            }),
          }),
        });
      }
      if (isSecretConfigured(slackWebhook)) {
        tasks.push({
          canal: "slack",
          envio: safeFetch(slackWebhook!, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: `${alertPayload.subject}\n\`\`\`${alertPayload.body}\`\`\``,
            }),
          }),
        });
      }
      if (tasks.length) {
        const results = await Promise.allSettled(tasks.map((t) => t.envio));
        for (const [indice, r] of results.entries()) {
          const canal = tasks[indice].canal;
          if (r.status === "rejected") {
            log.error("Alert dispatch failed", {
              canal,
              reason: String(r.reason),
            });
            continue;
          }
          // `fetch` so rejeita em falha de rede: resposta 4xx/5xx chega aqui
          // como `fulfilled`. O `void r.value.text()` que havia antes jogava o
          // motivo fora, entao alerta critico recusado pelo provedor (dominio
          // nao verificado, webhook revogado) sumia sem deixar rastro.
          const corpo = await r.value.text();
          if (!r.value.ok) {
            log.error("Alert dispatch rejected by provider", {
              canal,
              status: r.value.status,
              corpo: corpo.slice(0, 500),
            });
          }
        }
      }

      // Canal unico de aviso aos colaboradores da Promo Brindes (WhatsApp da
      // empresa / Zapp Web V2): contato operacional e grupos de trabalho. Grupo
      // de WhatsApp nao e lugar para dado pessoal: IP e identificacao do usuario
      // ficam no evento e no painel, fora da mensagem.
      const avisoInterno = await invokeFunction("whatsapp-notification", {
        action: "send_internal_alert",
        template: "seguranca_critica",
        variables: {
          message:
            `🚨 *Loggi Flow — Evento crítico de segurança*\n\n` +
            `Tipo: *${event.event_type}*\n${event.description}\n` +
            `_IP e usuário no painel de segurança._`,
        },
      });
      if (!avisoInterno.ok) {
        log.error("Alerta de segurança não enviado ao WhatsApp interno", {
          reason: avisoInterno.reason,
        });
      }
    }

    return new Response(JSON.stringify({ success: true, event_id: data.id }), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    log.error("Security event logging error:", { error: String(error) });
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
};

if (import.meta.main) Deno.serve(handler);
