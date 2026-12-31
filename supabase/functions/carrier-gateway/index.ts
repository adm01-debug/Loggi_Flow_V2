// `carrier-gateway` — etapa 026 do PLANO_TRANSPORTADORAS_200_ETAPAS.
//
// Uma porta só para as transportadoras: o front manda
// `{ carrier, operation, payload }` e recebe o envelope do contrato (etapa 025),
// qualquer que seja a transportadora. A lógica de roteamento vive em
// `_shared/carrierGateway.ts` (pura, testada no vitest); aqui fica só o que
// depende do runtime: CORS, identidade, rate limit e circuit breaker.
//
// O circuit breaker é aberto por transportadora (`carrier:<slug>`), que é o que
// garante o critério do plano: derrubar uma não afeta as outras.
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { MENSAGEM_SEM_ALCADA, temAlcadaFinanceira } from "../_shared/alcadaFinanceira.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import { withCircuitBreaker } from "../_shared/circuitBreaker.ts";
import { log } from "../_shared/logger.ts";
import { registrarRequestId, REQUEST_ID_HEADER } from "../_shared/requestId.ts";
import {
  gatewayCatalog,
  routeCarrierRequest,
  type GatewayResult,
} from "../_shared/carrierGateway.ts";
import { credenciaisDaTela } from "../_shared/carrierCredentialStore.ts";
import { DEFAULT_CARRIER_ADAPTERS } from "../_shared/carrierRegistry.ts";
import { claimIdempotencyKey } from "../_shared/idempotency.ts";
import { registrarChamadaDeTransportadora } from "../_shared/carrierApiCalls.ts";
import {
  type ConfigTransportadoraCotacao,
  normalizarConfigTransportadora,
} from "../_shared/carrierConfigTransportadora.ts";
import type { CarrierSlug } from "../_shared/carrierAdapter.ts";
import {
  PREFIXO_FLAGS_CARRIER,
  precisaSaberAdmin,
} from "../_shared/carrierFlags.ts";
import type { FeatureFlagRow } from "../_shared/featureFlags.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/** Cotação/tracking são interativos: 120/min por IP cobre a tela e o lote. */
const RATE_LIMIT = { maxRequests: 120, windowMs: 60_000 };

/**
 * Etapa 029 do plano Braspress: teto próprio por transportadora. O limite acima
 * conta todas as transportadoras num único balde por IP, então uma tela que
 * varre a frota inteira consome a cota das outras. Aqui cada transportadora tem
 * o seu balde — a chave é um slug sem `:`, como o `checkRateLimit` exige.
 */
const RATE_LIMIT_TRANSPORTADORA = { maxRequests: 60, windowMs: 60_000 };

/** Header padrão de idempotência; o corpo (`idempotencyKey`) serve de alternativa. */
const IDEMPOTENCY_HEADER = "Idempotency-Key";

/** Mesmo par usado pelas outras edges; o adapter da etapa 025 não faz sozinho. */
const CIRCUIT = { failureThreshold: 5, resetTimeoutMs: 30_000 };

/**
 * Etapa 034 — flags `carrier:*` (interruptor por transportadora e por
 * operação). Best-effort: sem banco ou com erro de leitura a lista volta vazia
 * e nada é bloqueado, que é o comportamento anterior às flags.
 */
async function carregarFlagsCarrier(): Promise<FeatureFlagRow[]> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return [];
  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await supabase
      .from("feature_flags")
      .select("key, is_enabled, metadata")
      .like("key", `${PREFIXO_FLAGS_CARRIER}%`);
    if (error) {
      log.warn("[carrier-gateway] Falha ao ler as flags carrier:*", {
        erro: error.message,
      });
      return [];
    }
    return (data ?? []) as FeatureFlagRow[];
  } catch (erro) {
    log.warn("[carrier-gateway] Flags carrier:* indisponíveis", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return [];
  }
}

/**
 * Etapa 015 — configuração de cotação da transportadora em `transportadoras`
 * (modal e tipo de frete padrão, limite de peso por modal). Best-effort: sem
 * banco, sem coluna ou com erro de leitura a cotação segue com o ambiente.
 */
async function carregarConfigTransportadora(
  slug: string,
): Promise<ConfigTransportadoraCotacao | null> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return null;
  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await supabase
      .from("transportadoras")
      .select(
        "codigo_integracao, modal_padrao, tipo_frete_padrao, limite_peso_modal",
      )
      .eq("codigo_integracao", slug)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) {
      log.warn(
        "[carrier-gateway] Falha ao ler a configuração da transportadora",
        {
          slug,
          erro: error.message,
        },
      );
      return null;
    }
    return normalizarConfigTransportadora(data);
  } catch (erro) {
    log.warn("[carrier-gateway] Configuração da transportadora indisponível", {
      slug,
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return null;
  }
}

/** E107: credenciais salvas na tela. Sem banco volta vazio e vale o ambiente. */
async function carregarCredenciaisDaTela(
  slugs: readonly string[],
): Promise<Record<string, string>> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return {};
  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const achadas = await Promise.all(
      slugs.map((slug) => credenciaisDaTela(supabase, slug)),
    );
    return Object.assign({}, ...achadas);
  } catch (erro) {
    log.warn("[carrier-gateway] Credenciais da tela indisponíveis", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return {};
  }
}

/** Papel do usuário só é consultado quando alguma flag exige `admin`. */
async function ehAdmin(sub: string | undefined): Promise<boolean> {
  if (!sub) return false;
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return false;
  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data } = await supabase.rpc("has_role", {
      _role: "admin",
      _user_id: sub,
    });
    return data === true;
  } catch {
    return false;
  }
}

function jsonResponse(req: Request, resultado: GatewayResult): Response {
  const headers = getCorsHeaders(req);
  return new Response(JSON.stringify(resultado.body), {
    status: resultado.status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

export async function handler(req: Request): Promise<Response> {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Identidade obrigatória: a anon key é pública e passa pelo `verify_jwt`
  // default da plataforma, então quem decide é o `requireUser`.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(
      JSON.stringify({
        ok: false,
        code: "UNAUTHORIZED",
        message: "Sessão inválida ou ausente",
      }),
      {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const requestId = registrarRequestId(req);

  if (req.method === "GET") {
    return new Response(
      JSON.stringify({
        ok: true,
        carriers: gatewayCatalog(DEFAULT_CARRIER_ADAPTERS, {
          ...Deno.env.toObject(),
          ...(await carregarCredenciaisDaTela(
            DEFAULT_CARRIER_ADAPTERS.map((adapter) => adapter.slug),
          )),
        }),
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          [REQUEST_ID_HEADER]: requestId,
        },
      },
    );
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({
        ok: false,
        code: "metodo_invalido",
        message: "Use GET ou POST",
      }),
      {
        status: 405,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          Allow: "GET, POST, OPTIONS",
        },
      },
    );
  }

  const limite = await checkRateLimit(req, "carrier-gateway", RATE_LIMIT);
  if (!limite.allowed) {
    return new Response(
      JSON.stringify({
        ok: false,
        code: "limite_de_requisicoes",
        message: limite.message || "Muitas chamadas em pouco tempo",
      }),
      {
        status: 429,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "Retry-After": "60",
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({
        ok: false,
        code: "corpo_invalido",
        message: "Corpo não é JSON",
      }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const pedido = (body ?? {}) as Record<string, unknown>;
  // Etapa 029: `Idempotency-Key` no header tem precedência sobre o campo do
  // corpo — o front pode usar o header sem poluir o payload da transportadora.
  const chaveInformada =
    req.headers.get(IDEMPOTENCY_HEADER) ?? pedido.idempotencyKey;

  // Etapa 029 do plano Braspress: teto por transportadora, além do global por
  // IP. Só transportadora conhecida entra no balde — slug arbitrário do corpo
  // não pode criar linha nova em `rate_limit_logs`.
  const transportadoraPedida =
    typeof pedido.carrier === "string" ? pedido.carrier : "";
  if (
    DEFAULT_CARRIER_ADAPTERS.some(
      (adapter) => adapter.slug === transportadoraPedida,
    )
  ) {
    const tetoT = await checkRateLimit(
      req,
      `carrier-gateway-${transportadoraPedida}`,
      RATE_LIMIT_TRANSPORTADORA,
    );
    if (!tetoT.allowed) {
      return new Response(
        JSON.stringify({
          ok: false,
          code: "limite_de_requisicoes",
          message:
            `Muitas chamadas para ${transportadoraPedida} em pouco tempo. ` +
            (tetoT.message || "Tente em um minuto."),
        }),
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "Retry-After": "60",
          },
        },
      );
    }
  }

  // Contrato de entrada v1 (`./contract.ts`) ligado ao handler: a recusa de
  // `carrier`/`operation` passa a sair no envelope unico de `_shared/contracts`
  // (422 `VALIDATION_FAILED` com `fields[].path`), o mesmo que o front ja le nas
  // outras edges. Fica DEPOIS do `requireUser` e dos dois tetos de taxa de
  // proposito: quem nao prova identidade recebe 401, nao um 422 que confirmaria
  // o formato esperado, e o balde por transportadora continua medindo o slug
  // CRU do corpo (trocar isso faria `carrier: "BRASPRESS"` passar a consumir uma
  // cota que hoje nao consome).
  //
  // O resultado validado e descartado de proposito: o schema so RECUSA. O
  // `texto()` do roteador (`_shared/carrierGateway.ts:89-91`) ja apara e baixa a
  // caixa do que segue adiante, entao reaproveitar a saida do schema nao mudaria
  // nenhum valor — e manter o corpo cru garante que nada no caminho abaixo mude
  // de comportamento.
  //
  // Os ramos `carrier_desconhecido` e `operacao_invalida` do roteador ficam
  // inalcancaveis por esta function, mas NAO sao codigo morto: `routeCarrierRequest`
  // e modulo puro chamado direto pelo vitest (`tests/contracts/carrier-gateway.spec.ts:77,89`),
  // que e quem cobre esses dois codigos.
  let erroDeContrato: Error | undefined;
  try {
    validarCom<unknown>(contratoDeEntrada, pedido);
  } catch (err) {
    erroDeContrato = err as Error;
  }
  if (erroDeContrato) {
    const falha =
      erroDeContrato instanceof ContractFailure
        ? erroDeContrato
        : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
    return fail(falha, req, { version: "v1", requestId });
  }

  // E106: a `lalamove-api` recebe este repasse como chamada interna, então a
  // alçada de quem pediu a corrida paga precisa ser conferida aqui.
  const operacaoPedida = String(pedido.operation ?? "").trim().toLowerCase();
  if (
    transportadoraPedida.trim().toLowerCase() === "lalamove" &&
    (operacaoPedida === "book" || operacaoPedida === "cancel") &&
    !(await temAlcadaFinanceira(auth.claims))
  ) {
    return jsonResponse(req, {
      status: 403,
      body: { ok: false, code: "SEM_ALCADA", message: MENSAGEM_SEM_ALCADA },
    });
  }

  const flags = await carregarFlagsCarrier();
  const configDaTransportadora = DEFAULT_CARRIER_ADAPTERS.some(
    (adapter) => adapter.slug === transportadoraPedida,
  )
    ? await carregarConfigTransportadora(transportadoraPedida)
    : null;
  const isAdmin = precisaSaberAdmin(flags)
    ? await ehAdmin(auth.claims.sub)
    : undefined;

  const inicioDaChamada = Date.now();

  const resultado = await routeCarrierRequest({
    adapters: DEFAULT_CARRIER_ADAPTERS,
    body: { ...pedido, idempotencyKey: chaveInformada },
    context: {
      requestId,
      userId: auth.claims.sub,
      carrierConfig: configDaTransportadora,
      // As demais passam pela edge propria, que ja busca a credencial da tela.
      ...(transportadoraPedida === "braspress"
        ? { credenciais: await carregarCredenciaisDaTela(["braspress"]) }
        : {}),
    },
    flags,
    ...(isAdmin !== undefined ? { isAdmin } : {}),
    breaker: (slug: CarrierSlug, call) =>
      withCircuitBreaker(`carrier:${slug}`, call, CIRCUIT),
    // A tabela `idempotency_keys` só guarda a chave (provider + event_id), não a
    // resposta: a repetição devolve 409 em vez do envelope anterior. Guardar a
    // resposta exige coluna nova (`[DDL]`, etapa 029 item 3).
    idempotency: async (chave) => {
      const claim = await claimIdempotencyKey("carrier-gateway", chave);
      return claim.duplicate ? { repetida: true } : { repetida: false };
    },
  });

  log.info("carrier-gateway", {
    requestId,
    status: resultado.status,
    carrier: pedido.carrier,
    operation: pedido.operation,
  });

  // Etapa 032 do plano de transportadoras: uma linha por chamada em
  // `carrier_api_calls`, para a tela conseguir responder "por que essa cotacao
  // falhou ontem". Best-effort: sem tabela ou sem env, a resposta segue igual.
  const latenciaMs = Date.now() - inicioDaChamada;
  const corpoDaResposta = resultado.body as {
    carrier?: unknown;
    operation?: unknown;
    ok?: unknown;
    error?: { code?: unknown; message?: unknown } | null;
    code?: unknown;
    message?: unknown;
  };
  const transportadora =
    typeof corpoDaResposta.carrier === "string"
      ? corpoDaResposta.carrier
      : typeof pedido.carrier === "string"
        ? pedido.carrier
        : null;
  const operacao =
    typeof corpoDaResposta.operation === "string"
      ? corpoDaResposta.operation
      : typeof pedido.operation === "string"
        ? pedido.operation
        : null;
  if (transportadora && operacao) {
    const codigoDoErro =
      typeof corpoDaResposta.error?.code === "string"
        ? corpoDaResposta.error.code
        : typeof corpoDaResposta.code === "string"
          ? corpoDaResposta.code
          : undefined;
    const mensagemDoErro =
      typeof corpoDaResposta.error?.message === "string"
        ? corpoDaResposta.error.message
        : typeof corpoDaResposta.message === "string"
          ? corpoDaResposta.message
          : undefined;
    await registrarChamadaDeTransportadora({
      carrier: transportadora,
      operation: operacao,
      statusCode: resultado.status,
      ok: corpoDaResposta.ok === true,
      latencyMs: latenciaMs,
      errorCode: codigoDoErro,
      errorMessage: mensagemDoErro,
      userId: auth.claims.sub,
      requestId,
    });
  }

  const resposta = jsonResponse(req, resultado);
  resposta.headers.set(REQUEST_ID_HEADER, requestId);
  return resposta;
}

handler;

if (import.meta.main) Deno.serve(handler);
