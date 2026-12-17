import { requireUser } from "../_shared/auth.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import {
  requireString,
  ValidationError,
  validationErrorResponse,
} from "../_shared/validate.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";

/**
 * Envia por e-mail (via resend-email) a cotação que o Nexus Blast
 * (CotacaoMultiCanal.tsx) registrava como "Email Automático Enviado" sem
 * mandar nada — ficha docs/pendencias/03-19. Qualquer usuário autenticado
 * pode chamar: é uma ação de negócio comum (pedir cotação), não administrativa.
 */

const EMAIL = /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface CotacaoEmailRequest {
  to: string;
  transportadora: string;
  origem: string;
  destino: string;
  peso_kg?: string;
  volumes?: string;
  valor_mercadoria?: string;
  observacoes?: string;
}

function parseRequest(body: Record<string, unknown>): CotacaoEmailRequest {
  const to = requireString(body, "to", { maxLength: 320, pattern: EMAIL });
  const transportadora = requireString(body, "transportadora", {
    maxLength: 200,
  });
  const origem = requireString(body, "origem", { maxLength: 200 });
  const destino = requireString(body, "destino", { maxLength: 200 });

  const opcional = (field: string, maxLength: number): string | undefined => {
    const val = body[field];
    if (val === undefined || val === null || val === "") return undefined;
    return requireString(body, field, { maxLength });
  };

  return {
    to,
    transportadora,
    origem,
    destino,
    peso_kg: opcional("peso_kg", 50),
    volumes: opcional("volumes", 50),
    valor_mercadoria: opcional("valor_mercadoria", 50),
    observacoes: opcional("observacoes", 2000),
  };
}

function montarHtml(dados: CotacaoEmailRequest): string {
  const linhas = [
    `<tr><td><strong>Origem</strong></td><td>${escapeHtml(dados.origem)}</td></tr>`,
    `<tr><td><strong>Destino</strong></td><td>${escapeHtml(dados.destino)}</td></tr>`,
  ];
  if (dados.peso_kg) {
    linhas.push(
      `<tr><td><strong>Peso</strong></td><td>${escapeHtml(dados.peso_kg)} kg</td></tr>`,
    );
  }
  if (dados.volumes) {
    linhas.push(
      `<tr><td><strong>Volumes</strong></td><td>${escapeHtml(dados.volumes)}</td></tr>`,
    );
  }
  if (dados.valor_mercadoria) {
    linhas.push(
      `<tr><td><strong>Valor da mercadoria</strong></td><td>R$ ${escapeHtml(dados.valor_mercadoria)}</td></tr>`,
    );
  }
  if (dados.observacoes) {
    linhas.push(
      `<tr><td><strong>Observações</strong></td><td>${escapeHtml(dados.observacoes)}</td></tr>`,
    );
  }

  return `<p>Olá, ${escapeHtml(dados.transportadora)}.</p>
<p>Solicitamos cotação de frete para o trajeto abaixo:</p>
<table cellpadding="6" style="border-collapse:collapse">${linhas.join("")}</table>
<p>Favor responder este e-mail com o valor e prazo de entrega.</p>`;
}

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  try {
    const auth = await requireUser(req);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const rateLimit = await checkRateLimitSafe(req, "send-cotacao-email", {
      maxRequests: 10,
      windowMs: 60_000,
    });
    if (!rateLimit.allowed) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "rate_limited",
          message: "Muitas requisições. Tente novamente em alguns instantes.",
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

    const dados = parseRequest((await req.json()) as Record<string, unknown>);

    const envio = await invokeFunction("resend-email", {
      to: dados.to,
      subject: `Solicitação de cotação de frete — ${dados.origem} → ${dados.destino}`,
      html: montarHtml(dados),
    });

    if (!envio.ok) {
      log.error("send-cotacao-email: falha ao enviar", {
        reason: envio.reason,
      });
      return new Response(
        JSON.stringify({
          success: false,
          error: "Falha ao enviar e-mail de cotação",
        }),
        {
          status: 502,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return validationErrorResponse(error, headers);
    }
    return internalErrorResponse(error, headers, "send-cotacao-email");
  }
};

if (import.meta.main) Deno.serve(handler);
