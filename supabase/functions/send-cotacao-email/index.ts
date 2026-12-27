import { requireUser } from "../_shared/auth.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { v1 as contratoDeEntrada, type Input } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { comoJson, validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";

/**
 * Envia por e-mail (via resend-email) a cotação que o Nexus Blast
 * (CotacaoMultiCanal.tsx) registrava como "Email Automático Enviado" sem
 * mandar nada — ficha docs/pendencias/03-19. Qualquer usuário autenticado
 * pode chamar: é uma ação de negócio comum (pedir cotação), não administrativa.
 */

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function montarHtml(dados: Input): string {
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

    // O schema Zod de `contract.ts` e quem recusa, sobre o corpo CRU e depois
    // do `requireUser` e do limitador acima: quem nao prova identidade recebe
    // 401, nao um 422 que confirmaria o formato esperado. Ate aqui a recusa era
    // o 422 proprio de `validationErrorResponse` (`field` + texto livre, sem
    // `version` nem `requestId`) e corpo nao-JSON virava 500 pelo
    // `internalErrorResponse`; agora as duas saem no envelope unico de
    // `_shared/contracts` — 422 `VALIDATION_FAILED` com `fields[].path`
    // apontando o campo, 400 `INVALID_JSON` para corpo malformado.
    //
    // Mudou tambem o envelope do corpo que e JSON VALIDO mas nao e objeto, que
    // ja era recusado nas duas versoes: `null` estourava TypeError em
    // `parseRequest` e saia 500 pelo `internalErrorResponse`, e `[]`, `"texto"`,
    // `7` e `true` saiam 422 citando `to`; agora os cinco medem 422 com
    // `fields[0].path = "(raiz)"`.
    //
    // O conjunto recusado e o mesmo de antes: `contract.ts` repete teto por teto
    // (medidos sobre o texto aparado, como `requireString` media) e mantem
    // `null` e `""` nos opcionais como campo ausente. O `.trim()` do schema
    // tambem normaliza, entao `parseRequest` ficou sem nenhum caminho proprio e
    // saiu junto com a copia do regex de e-mail.
    //
    // `validarCom<unknown>` + cast, como em `webhook-status/index.ts:70`: a
    // assinatura `ZodType<T>` so casa com schema cuja ENTRADA e igual a SAIDA, e
    // aqui `.trim()` e `z.preprocess` fazem as duas diferirem (na entrada
    // `peso_kg` e `unknown`, na saida `string | undefined`). O valor devolvido e
    // a saida do schema, que e `Input`.
    //
    // `req.text()` fica FORA do try, como nos irmaos da mesma leva
    // (`webhook-status/index.ts:65`, `secure-store/index.ts:68`): falha de
    // LEITURA do corpo (stream abortado) e erro interno e tem de sair 500 pelo
    // `internalErrorResponse` do catch externo — dentro do try viraria 422 com
    // a mensagem crua do erro em `message`. So `comoJson` (dele e o 400
    // `INVALID_JSON`) e `validarCom` ficam dentro.
    const texto = await req.text();
    let dados: Input;
    try {
      dados = validarCom<unknown>(contratoDeEntrada, comoJson(texto)) as Input;
    } catch (err) {
      const falha =
        err instanceof ContractFailure
          ? err
          : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }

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
    return internalErrorResponse(error, headers, "send-cotacao-email");
  }
};

if (import.meta.main) Deno.serve(handler);
