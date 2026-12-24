import { safeFetch } from "../_shared/safeFetch.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/** Cliente sem schema gerado: as tabelas novas (etapa 014/015) não estão em types.ts aqui. */
type SupabaseAdmin = ReturnType<typeof createClient<any, "public", "public">>;
import { getCorsHeaders, corsResponse } from "../_shared/cors.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import {
  coberturaDoRegistro,
  malhaVencida,
  registroDaMalha,
  unidadeDaMalha,
} from "../_shared/malhaCep.ts";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
/**
 * Etapa 041 — o TMS so gera cotacao com protocolo quando o pedido esta fechado.
 * Sem CNPJ do destinatario, contato e telefone a RTE devolve cotacao sem
 * numero, e o envio fica sem a chave de rastreio. O 422 explica o que faltou.
 */
function validarFechamentoDaCotacao(body: unknown): void {
  const faltando = camposFaltando((body ?? {}) as Record<string, unknown>);
  if (faltando.length === 0) return;
  throw new RTEError(
    mensagemDeFechamentoIncompleto(faltando),
    "RTE_BAD_REQUEST",
    422,
    QUOTATION_GATEWAY,
  );
}

function idDaEntregaDoBody(params: Record<string, unknown>): string | null {
  for (const chave of ["entregaId", "entrega_id", "EntregaId"]) {
    const valor = params[chave];
    if (typeof valor === "string" && valor.trim()) return valor.trim();
  }
  return null;
}

/**
 * Etapa 041 — grava o `ProtocolNumber` no envio vivo da entrega.
 *
 * Reentrega tem envio proprio: o protocolo so entra no envio quando ele ainda
 * nao tem numero, para nao apagar o identificador do despacho anterior.
 */
async function registrarProtocoloNoEnvio(
  supabase: SupabaseAdmin,
  params: { entregaId: string; protocolo: string },
): Promise<string | null> {
  const { data: entrega, error } = await supabase
    .from("entregas")
    .select("id, codigo_rastreamento, transportadora_id")
    .eq("id", params.entregaId)
    .maybeSingle();
  if (error || !entrega) {
    log.warn("[rodonaves-api] Entrega da cotacao nao encontrada", {
      entrega: params.entregaId,
      erro: error?.message,
    });
    return null;
  }
  let transportadoraId = (entrega.transportadora_id as string | null) ?? null;
  if (!transportadoraId) {
    const { data: rodonaves } = await supabase
      .from("transportadoras")
      .select("id")
      .eq("codigo_integracao", "rodonaves")
      .maybeSingle();
    transportadoraId = (rodonaves?.id as string | undefined) ?? null;
  }
  if (!transportadoraId) return null;

  const envioId = await garantirEnvioDaEntrega(supabase, {
    id: entrega.id as string,
    codigo_rastreamento: (entrega.codigo_rastreamento as string | null) ?? null,
    transportadora_id: transportadoraId,
  });
  if (!envioId) return null;

  const { data: envio } = await supabase
    .from("envios_transportadora")
    .select("protocolo")
    .eq("id", envioId)
    .maybeSingle();
  const protocoloAtual = (envio?.protocolo as string | null) ?? null;
  if (protocoloAtual && protocoloAtual.trim()) return envioId;

  const { error: erroUpdate } = await supabase
    .from("envios_transportadora")
    .update({
      protocolo: params.protocolo,
      status_normalizado: "cotado",
      updated_at: new Date().toISOString(),
    })
    .eq("id", envioId);
  if (erroUpdate) {
    log.warn("[rodonaves-api] Protocolo nao gravado no envio", {
      envio: envioId,
      erro: erroUpdate.message,
    });
    return envioId;
  }
  return envioId;
}

/**
 * Etapa 041 — depois de gerar a cotacao, guarda o protocolo no envio e o
 * devolve no corpo para a tela mostrar o numero.
 */
async function registrarProtocoloDaCotacao(
  params: Record<string, unknown>,
  result: unknown,
): Promise<unknown> {
  const protocolo = protocoloDaResposta(result);
  if (!protocolo) return result;
  const comProtocolo =
    result && typeof result === "object" && !Array.isArray(result)
      ? { ...(result as Record<string, unknown>), protocolo }
      : result;
  const entregaId = idDaEntregaDoBody(params);
  if (!entregaId) return comProtocolo;
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  await registrarProtocoloNoEnvio(supabase, { entregaId, protocolo });
  return comProtocolo;
}

import {
  requireString,
  requireNumber,
  ValidationError,
  validationErrorResponse,
} from "../_shared/validate.ts";
import { getCircuitBreaker } from "../_shared/circuitBreaker.ts";
import { getRedisClient } from "../_shared/redis.ts";
import {
  TOKEN_TTL_SECONDS,
  chaveTokenGateway,
  validadeDoToken,
} from "../_shared/rodonaves-token.ts";
import {
  traduzErroDaRte,
  type CampoInvalido,
} from "../_shared/rodonaves-errors.ts";
import {
  CEP_CACHE_TTL_SECONDS,
  chaveCacheCep,
  enderecoDaBrasilApi,
  enderecoDaRte,
  enderecoDoViaCep,
  normalizaCep,
  type EnderecoResolvido,
} from "../_shared/rodonaves-address.ts";
import {
  fatorCubagemCadastrado,
  fatorCubagemEfetivo,
  notaDoFatorCubagem,
} from "../_shared/rodonaves-cubagem.ts";
import { log } from "../_shared/logger.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { telefoneValido } from "../_shared/telefone.ts";
import { FLAG_AVISO_CLIENTE } from "../_shared/avisoAoCliente.ts";
import { isFlagEnabled, type FeatureFlagRow } from "../_shared/featureFlags.ts";
import {
  deveEscalarPrazo,
  gatilhoDoPrazo,
  grauDaSituacao,
  mensagemDePrazoAoCliente,
  mensagemDePrazoAoInterno,
  situacaoDoPrazoCliente,
  type SituacaoPrazoCliente,
} from "../_shared/prazoDoCliente.ts";
import { internalErrorResponse } from "../_shared/httpError.ts";
import { isSecretConfigured } from "../_shared/secretConfig.ts";
import { mapWithLimit, withFallback } from "./fallback.ts";
import {
  type EntregaSemComprovante,
  classificarSemComprovante,
  descricaoDaPendencia,
  nomeDoCliente,
  JANELA_DE_BUSCA_DIAS,
} from "../_shared/comprovantesPendentes.ts";
import { guardarComprovanteDaEntrega } from "../_shared/comprovanteNoStorage.ts";
import {
  compararRecebedor,
  descricaoDaValidacao,
} from "../_shared/comprovanteValidacao.ts";
import { dadosDaColetaRte } from "../_shared/coletaRte.ts";
import {
  janelaDeColetas,
  LIMITE_CONSULTAS_POR_RODADA,
  precisaConsultarColeta,
  protocoloDaColeta,
} from "../_shared/coletasConsultaRte.ts";
import { coletaCriadaUtil, dadosDaColetaCriada } from "../_shared/coletaCriada.ts";
import {
  camposObrigatoriosFaltando,
  cidadeDoItem,
  dataPrevistaEntrega,
  diasAte,
  distanciaDaCotacao,
  envelopeLegado,
  montaSimulacaoCotacao,
  normalizaCityId,
  prazosPorTipo,
  prazoDoDestinatario,
  resumoCotacao,
  tipoPorDocumento,
  validadeDaCotacao,
  coberturaBloqueiaCotacao,
  mensagemForaDeCobertura,
  chaveDeSimulacao,
} from "../_shared/rodonaves-quotation.ts";
import {
  camposFaltando,
  mensagemDeFechamentoIncompleto,
  protocoloDaResposta,
} from "../_shared/cotacaoFechamento.ts";
import {
  extraiMalha,
  parametrosMalha,
  type EnderecoMalha,
  type MalhaAtendida,
} from "../_shared/rodonaves-coverage.ts";
import {
  ACAO_OCORRENCIA_CRITICA,
  codigosDesconhecidos,
  eventosCrus,
  eventosOrdenados,
  identificadoresDeRastreio,
  isCritico,
  linhasDeEventos,
  mascararIdentificador,
  parametrosDeRastreio,
  rastrearComCadeia,
  reagendamentosDosEventos,
  recusasDeNf,
  statusDoEvento,
  ultimoEvento,
} from "../_shared/rodonaves-tracking.ts";
import {
  descricaoDaReversa,
  motivoDaReversa,
  precisaLogisticaReversa,
  prioridadeDaReversa,
} from "../_shared/logisticaReversa.ts";
import {
  passosParaLinhas,
  precisaDosPassos,
} from "../_shared/rodonaves-steps.ts";
import {
  AMOUNT_BY_PAGE_PEQUENO,
  dividirJanela,
  entregaAfetada,
  fretesDoLote,
  identificadoresAfetados,
  janelasDiarias,
  janelaDoMes,
  mesValido,
  MES_INICIAL_HISTORICO,
  paginaRepetida,
  proximoMes,
  PROFUNDIDADE_MAXIMA,
  resumoDaVarredura,
  type FreteDoLote,
  type Janela,
  type ResumoJanela,
} from "../_shared/rodonaves-batch.ts";
import {
  documentoFormatado,
  freteNaoVinculado,
  linhasDeFretesAvulsos,
  nfNormalizada,
  type CandidataEntrega,
} from "../_shared/rodonaves-fretes-avulsos.ts";

/**
 * Etapa 027 — dicionário de códigos (etapa 016) lido do banco. Best-effort:
 * sem banco, sem RLS ou com erro de rede o rastreio segue com o mapa estático
 * de `rodonaves-events.ts`, que é o comportamento anterior.
 */
async function carregarDicionarioRodonaves(): Promise<DicionarioCodigos> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return DICIONARIO_VAZIO;
  try {
    const supabase = createClient(supabaseUrl, serviceKey);
    const { data, error } = await supabase
      .from("codigos_rastreio")
      .select(
        "transportadora, sistema, codigo, fase, categoria, severidade, rotulo, conhecido",
      )
      .eq("transportadora", "rodonaves");
    if (error) {
      log.warn("[rodonaves-api] Falha ao ler o dicionário de códigos", {
        erro: error.message,
      });
      return DICIONARIO_VAZIO;
    }
    return criarDicionario((data ?? []) as LinhaCodigoRastreio[], "rodonaves");
  } catch (erro) {
    log.warn("[rodonaves-api] Dicionário de códigos indisponível", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return DICIONARIO_VAZIO;
  }
}

/**
 * Etapa 051 — garante o envio da entrega em `envios_transportadora`.
 *
 * A tabela da etapa 014 é a dona natural dos eventos de rastreio: um envio por
 * despacho, protocolo como chave. Reentrega cria outro envio em vez de
 * sobrescrever o histórico do anterior.
 */
async function garantirEnvioDaEntrega(
  supabase: SupabaseAdmin,
  entrega: {
    id: string;
    codigo_rastreamento?: string | null;
    transportadora_id?: string | null;
  },
): Promise<string | null> {
  const { data: vigente } = await supabase
    .from("envios_transportadora")
    .select("id")
    .eq("entrega_id", entrega.id)
    .is("deleted_at", null)
    .is("cancelado_em", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (vigente?.id) return String(vigente.id);
  if (!entrega.transportadora_id) return null;
  const protocolo = entrega.codigo_rastreamento?.trim() || null;
  const { data: criado, error } = await supabase
    .from("envios_transportadora")
    .insert({
      entrega_id: entrega.id,
      transportadora_id: entrega.transportadora_id,
      protocolo,
      status_normalizado: "em_transito",
    })
    .select("id")
    .maybeSingle();
  if (error) {
    // 23505 = já existe envio vivo com este protocolo: reaproveita em vez de
    // derrubar o sync inteiro.
    if ((error as { code?: string }).code === "23505" && protocolo) {
      const { data: porProtocolo } = await supabase
        .from("envios_transportadora")
        .select("id")
        .eq("transportadora_id", entrega.transportadora_id)
        .eq("protocolo", protocolo)
        .is("deleted_at", null)
        .limit(1)
        .maybeSingle();
      if (porProtocolo?.id) return String(porProtocolo.id);
    }
    log.warn("[rodonaves-api] Não foi possível criar o envio do rastreio", {
      entrega: entrega.id,
      erro: error.message,
    });
    return null;
  }
  return criado?.id ? String(criado.id) : null;
}

import {
  DICIONARIO_VAZIO,
  criarDicionario,
  type DicionarioCodigos,
  type LinhaCodigoRastreio,
} from "../_shared/carrierDicionarioCodigos.ts";

// Rodonaves API Gateways
const TRACKING_GATEWAY = "https://tracking-apigateway.rte.com.br";
const QUOTATION_GATEWAY = "https://quotation-apigateway.rte.com.br";
// Não existe gateway de prazo na RTE: o SLA vem da simulação de cotação.
// O domínio legado de prazo foi aposentado pelo parceiro (404 em todos os paths).
const PICKUP_GATEWAY = "https://pickup-apigateway.rte.com.br";
const CUSTOMER_GATEWAY = "https://customer-apigateway.rte.com.br";
const SELFATTENDANCE_GATEWAY = "https://selfattendance-apigateway.rte.com.br";
const UNITTOCITY_GATEWAY = "https://unittocity-apigateway.rte.com.br";
const PAYMENTS_GATEWAY = "https://payments-apigateway.rte.com.br";
const DNE_GATEWAY = "https://dne-apigateway.rte.com.br";

/**
 * Perfis de timeout por gateway (ms), derivados do SLA implícito medido:
 * tracking P95 5s, quotation/customer P95 10s, selfattendance 12s, pickup 15s.
 * Usar um timeout único faz a coleta abortar cedo e o rastreio esperar demais.
 */
const GATEWAY_TIMEOUT: Record<string, number> = {
  [TRACKING_GATEWAY]: 8_000,
  [QUOTATION_GATEWAY]: 14_000,
  [PICKUP_GATEWAY]: 20_000,
  [CUSTOMER_GATEWAY]: 14_000,
  [SELFATTENDANCE_GATEWAY]: 16_000,
  [UNITTOCITY_GATEWAY]: 14_000,
  [PAYMENTS_GATEWAY]: 16_000,
  [DNE_GATEWAY]: 8_000,
};
const DEFAULT_TIMEOUT = 15_000;

function timeoutFor(gateway: string): number {
  return GATEWAY_TIMEOUT[gateway] ?? DEFAULT_TIMEOUT;
}

/** Erro tipado da integração RTE, com classificação de causa. */
class RTEError extends Error {
  constructor(
    message: string,
    readonly code:
      | "RTE_SCOPE_BLOCKED"
      | "RTE_UPSTREAM_ERROR"
      | "RTE_TIMEOUT"
      | "RTE_AUTH_FAILED"
      | "RTE_BAD_REQUEST"
      | "RTE_NOT_CONFIGURED",
    readonly httpStatus: number,
    readonly gateway: string,
    readonly detalhe?: { publica: string; campos: CampoInvalido[] },
  ) {
    super(message);
    this.name = "RTEError";
  }
}

/**
 * Mensagem que o front pode mostrar, decidida pelo código que nós lançamos — o
 * texto do parceiro muda sem aviso e nunca chega à resposta.
 */
const MENSAGEM_POR_CODIGO: Record<RTEError["code"], string> = {
  RTE_AUTH_FAILED: "Falha de autenticacao na transportadora",
  RTE_SCOPE_BLOCKED: "A transportadora bloqueou o acesso a este recurso",
  RTE_TIMEOUT: "A transportadora demorou demais para responder",
  RTE_BAD_REQUEST: "A transportadora recusou a solicitacao",
  RTE_UPSTREAM_ERROR: "Falha ao chamar a transportadora",
  RTE_NOT_CONFIGURED: "Credenciais da transportadora nao configuradas",
};

function classifyStatus(status: number): RTEError["code"] {
  if (status === 401) return "RTE_AUTH_FAILED";
  if (status === 403) return "RTE_SCOPE_BLOCKED";
  if (status >= 500) return "RTE_UPSTREAM_ERROR";
  return "RTE_BAD_REQUEST";
}

/**
 * Monta o erro do gateway ja com a traducao do corpo, quando ela existe. A
 * mensagem publica e a nossa — o texto do parceiro continua so no log.
 */
function erroDoGateway(
  gateway: string,
  mensagemTecnica: string,
  status: number,
  corpo: string,
): RTEError {
  const traduzido = traduzErroDaRte(status, corpo);
  if (!traduzido) {
    return new RTEError(
      mensagemTecnica,
      classifyStatus(status),
      status,
      gateway,
    );
  }
  return new RTEError(mensagemTecnica, traduzido.code, status, gateway, {
    publica: traduzido.mensagem,
    campos: traduzido.campos,
  });
}

/** Executa um fetch com AbortController respeitando o perfil do gateway. */
async function fetchWithTimeout(
  gateway: string,
  url: string,
  init: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutFor(gateway));
  try {
    return await safeFetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (controller.signal.aborted) {
      throw new RTEError(
        `Timeout de ${timeoutFor(gateway)}ms no gateway ${gateway}`,
        "RTE_TIMEOUT",
        504,
        gateway,
      );
    }
    throw new RTEError(message, "RTE_UPSTREAM_ERROR", 502, gateway);
  } finally {
    clearTimeout(timer);
  }
}

const rodonavesBreaker = getCircuitBreaker("rodonaves", {
  failureThreshold: 10,
  resetTimeoutMs: 60000, // 1 minuto: a interface CircuitOptions usa resetTimeoutMs
});

// Cache de token por gateway: memoria do isolate + Redis compartilhado.
const tokenCache: Record<string, { token: string; expiresAt: number }> = {};
// Single-flight: chamadas simultaneas esperam o mesmo pedido de token.
const tokenEmVoo = new Map<string, Promise<string>>();

/** Esquece o token do gateway (memoria e Redis) para forcar renovacao. */
async function esqueceToken(gateway: string): Promise<void> {
  delete tokenCache[gateway];
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.del(chaveTokenGateway(gateway));
  } catch (error) {
    log.warn("[rodonaves-api] Falha ao limpar o token no Redis", {
      gateway,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/** Login na RTE. Cada gateway emite o proprio token OAuth. */
async function pedeToken(gateway: string): Promise<string> {
  const username = Deno.env.get("RODONAVES_USERNAME");
  const password = Deno.env.get("RODONAVES_PASSWORD");
  // Sem credencial e' configuracao pendente, nao falha interna: o cron e o
  // painel recebem 503 com codigo estavel em vez de um 500 generico.
  if (!isSecretConfigured(username) || !isSecretConfigured(password))
    throw new RTEError(
      "Credenciais da RTE nao configuradas",
      "RTE_NOT_CONFIGURED",
      503,
      gateway,
    );

  const response = await fetchWithTimeout(gateway, `${gateway}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      auth_type: "DEV",
      grant_type: "password",
      username: username!,
      password: password!,
    }).toString(),
  });

  if (!response.ok) {
    const text = await response.text();
    // O corpo do erro de login vem do parceiro: fica no log, nunca na mensagem.
    log.error("[rodonaves-api] Falha no login na RTE:", {
      gateway,
      status: response.status,
      body: text.slice(0, 500),
    });
    throw new RTEError(
      "Falha de autenticacao na transportadora",
      "RTE_AUTH_FAILED",
      502,
      gateway,
    );
  }
  const data = await response.json();
  if (typeof data.access_token !== "string" || data.access_token === "") {
    throw new RTEError(
      "Token vazio na resposta da transportadora",
      "RTE_AUTH_FAILED",
      502,
      gateway,
    );
  }
  tokenCache[gateway] = {
    token: data.access_token,
    expiresAt: Date.now() + TOKEN_TTL_SECONDS * 1000,
  };
  return data.access_token;
}

function getToken(gateway: string): Promise<string> {
  const cached = tokenCache[gateway];
  if (cached && validadeDoToken(cached.expiresAt)) return cached.token;

  const emVoo = tokenEmVoo.get(gateway);
  if (emVoo) return emVoo;

  const pedido = (async () => {
    const redis = getRedisClient();
    const chave = chaveTokenGateway(gateway);
    if (redis) {
      try {
        const doRedis = await redis.get<string>(chave);
        if (typeof doRedis === "string" && doRedis !== "") {
          tokenCache[gateway] = {
            token: doRedis,
            expiresAt: Date.now() + TOKEN_TTL_SECONDS * 1000,
          };
          return doRedis;
        }
      } catch (error) {
        log.warn("[rodonaves-api] Falha ao ler o token no Redis", {
          gateway,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const token = await pedeToken(gateway);
    if (redis) {
      try {
        await redis.set(chave, token, { ex: TOKEN_TTL_SECONDS });
      } catch (error) {
        log.warn("[rodonaves-api] Falha ao gravar o token no Redis", {
          gateway,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return token;
  })().finally(() => tokenEmVoo.delete(gateway));

  tokenEmVoo.set(gateway, pedido);
  return pedido;
}

// Helper: build query string from params object
// Helper: build query string from params object
function buildQS(
  params: Record<string, string | number | boolean | undefined>,
): URLSearchParams {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  return qs;
}

// Helper: authenticated GET
async function apiGet(
  gateway: string,
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
) {
  return await rodonavesBreaker.execute(async () => {
    const qs = buildQS(params);
    const url = `${gateway}${path}${qs.toString() ? `?${qs}` : ""}`;

    const envia = async () => {
      const token = await getToken(gateway);
      const res = await fetchWithTimeout(gateway, url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await res.text();
      return { res, body };
    };

    let { res, body } = await envia();
    if (res.status === 401) {
      // Token revogado/expirado antes do previsto: descarta e repete uma vez.
      log.warn("[rodonaves-api] Token recusado (401), renovando", {
        gateway,
        path,
      });
      await esqueceToken(gateway);
      ({ res, body } = await envia());
    }

    if (!res.ok) {
      // O corpo do erro vem do parceiro: fica no log, nunca na mensagem.
      log.error("[rodonaves-api] Falha no gateway RTE (GET):", {
        gateway,
        path,
        status: res.status,
        body: body.slice(0, 500),
      });
      throw erroDoGateway(gateway, `GET ${path} failed`, res.status, body);
    }
    // 204/205 = protocolo sem evento/ocorrencia. O gateway responde sem corpo;
    // `res.json()` estourava no parse e o rastreio virava erro. Aqui vira null,
    // que a tela pinta como estado vazio.
    if (res.status === 204 || res.status === 205) return null;
    if (body.trim() === "") return null;
    return JSON.parse(body);
  });
}

// Helper: authenticated POST/PUT/DELETE
async function apiMutate(
  gateway: string,
  method: string,
  path: string,
  body?: unknown,
  queryParams?: Record<string, string | number | boolean | undefined>,
) {
  return await rodonavesBreaker.execute(async () => {
    const qs = queryParams ? buildQS(queryParams) : new URLSearchParams();
    const url = `${gateway}${path}${qs.toString() ? `?${qs}` : ""}`;

    const envia = async () => {
      const token = await getToken(gateway);
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
      };
      const opts: RequestInit = { method, headers };
      if (body) {
        headers["Content-Type"] = "application/json";
        opts.body = JSON.stringify(body);
      }
      const res = await fetchWithTimeout(gateway, url, opts);
      const texto = await res.text();
      return { res, texto };
    };

    let { res, texto } = await envia();
    if (res.status === 401) {
      // Token revogado/expirado antes do previsto: descarta e repete uma vez.
      log.warn("[rodonaves-api] Token recusado (401) na mutacao, renovando", {
        gateway,
        path,
      });
      await esqueceToken(gateway);
      ({ res, texto } = await envia());
    }

    if (!res.ok) {
      log.error("[rodonaves-api] Falha no gateway RTE (mutacao):", {
        gateway,
        method,
        path,
        status: res.status,
        body: texto.slice(0, 500),
      });
      throw erroDoGateway(
        gateway,
        `${method} ${path} failed`,
        res.status,
        texto,
      );
    }
    try {
      return JSON.parse(texto);
    } catch {
      return { raw: texto };
    }
  });
}

// ==========================================
// R5 — FALLBACK DE ENDEREÇO (gateway DNE offline)
// ==========================================

async function fetchJson(
  url: string,
  timeoutMs: number,
): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await safeFetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cache em memoria da instancia: cobre repeticoes dentro da mesma execucao
 * mesmo sem Redis, com limite para nao crescer sem freio.
 */
const cepCacheMemoria = new Map<
  string,
  { endereco: EnderecoResolvido; expiraEm: number }
>();
const CEP_CACHE_MEMORIA_MAX = 500;

function guardaCepNaMemoria(key: string, endereco: EnderecoResolvido): void {
  if (cepCacheMemoria.size >= CEP_CACHE_MEMORIA_MAX) {
    const maisAntigo = cepCacheMemoria.keys().next().value;
    if (maisAntigo) cepCacheMemoria.delete(maisAntigo);
  }
  cepCacheMemoria.set(key, {
    endereco,
    expiraEm: Date.now() + CEP_CACHE_TTL_SECONDS * 1000,
  });
}

/**
 * Resolve endereco por CEP com cadeia de fallback:
 * SelfAttendance (`/webapi/city/zipcodeaddress`) -> ViaCEP -> BrasilAPI.
 * A fonte usada e sempre marcada na resposta, pois o gateway DNE da RTE esta
 * descontinuado. O resultado fica em cache (Redis + memoria da instancia).
 */
async function resolveAddressByZip(rawZip: string): Promise<EnderecoResolvido> {
  const zip = normalizaCep(rawZip);
  if (!zip) {
    throw new RTEError(
      "CEP inválido: informe 8 dígitos",
      "RTE_BAD_REQUEST",
      422,
      SELFATTENDANCE_GATEWAY,
    );
  }

  const cacheKey = chaveCacheCep(zip);
  const emMemoria = cepCacheMemoria.get(cacheKey);
  if (emMemoria && emMemoria.expiraEm > Date.now()) {
    return { ...emMemoria.endereco, cached: true };
  }

  const redis = getRedisClient();
  if (redis) {
    try {
      const cached = (await redis.get(cacheKey)) as EnderecoResolvido | null;
      if (cached?.city) {
        guardaCepNaMemoria(cacheKey, cached);
        log.info(`[Cache] Endereco do CEP ${zip} veio do Redis`);
        return { ...cached, cached: true };
      }
    } catch (error) {
      log.warn("[Cache] Falha ao ler o Redis", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const attempts: Array<() => Promise<EnderecoResolvido | null>> = [
    async () => {
      // R6: o endpoint real do CEP -> endereco e `/webapi/city/zipcodeaddress`
      // (selfattendance, endpoint 4); a rota antiga nao existe no spec.
      const data = await apiGet(
        SELFATTENDANCE_GATEWAY,
        "/webapi/city/zipcodeaddress",
        { zipCode: zip },
      );
      return enderecoDaRte(zip, data);
    },
    async () =>
      enderecoDoViaCep(
        zip,
        await fetchJson(`https://viacep.com.br/ws/${zip}/json/`, 6_000),
      ),
    async () =>
      enderecoDaBrasilApi(
        zip,
        await fetchJson(`https://brasilapi.com.br/api/cep/v2/${zip}`, 6_000),
      ),
  ];

  const errors: string[] = [];
  for (const attempt of attempts) {
    try {
      const resolved = await attempt();
      if (resolved?.city) {
        guardaCepNaMemoria(cacheKey, resolved);
        if (redis) {
          try {
            await redis.set(cacheKey, resolved, { ex: CEP_CACHE_TTL_SECONDS });
          } catch (error) {
            log.warn("[Cache] Falha ao gravar o Redis", {
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }
        return resolved;
      }
      errors.push("resposta sem cidade");
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  throw new RTEError(
    `Não foi possível resolver o CEP ${zip}. Tentativas: ${errors.join(" | ")}`,
    "RTE_UPSTREAM_ERROR",
    502,
    DNE_GATEWAY,
  );
}

// ==========================================
// R6 — MALHA DE ATENDIMENTO (unittocity)
// ==========================================

/**
 * Consulta a malha de atendimento pelo endereço de destino.
 *
 * O endpoint antigo (`/api/v1/unittocity`, só com CEP) responde 400 — o real é
 * `getWithHallsByDestinationAddressAndCustomers`, que exige cidade/UF/bairro e
 * os CNPJs consultados.
 */
function hallsByDestinationAddress(p: {
  endereco: EnderecoMalha;
  cnpjs: readonly string[];
}) {
  return apiGet(
    UNITTOCITY_GATEWAY,
    "/api/v1/unittocity/getWithHallsByDestinationAddressAndCustomers",
    parametrosMalha(p.endereco, p.cnpjs),
  );
}

function unitToCity(p: Record<string, unknown>) {
  const zipCode = String(p.zipCode ?? "").replace(/\D/g, "");
  if (p.city) {
    return hallsByDestinationAddress({
      endereco: {
        zipCode,
        city: String(p.city),
        state: String(p.state ?? ""),
        district: String(p.district ?? ""),
      },
      cnpjs: [],
    });
  }
  return apiGet(UNITTOCITY_GATEWAY, "/api/v1/unittocity", {
    ZipCode: zipCode,
    CityId: p.cityId as number,
  });
}

/** Verifica se um CEP está na malha atendida antes de disparar uma cotação. */
async function checkCoverage(rawZip: string, cnpjs: readonly string[] = []) {
  const zip = String(rawZip ?? "").replace(/\D/g, "");
  if (zip.length !== 8) {
    throw new RTEError(
      "CEP inválido: informe 8 dígitos",
      "RTE_BAD_REQUEST",
      422,
      UNITTOCITY_GATEWAY,
    );
  }
  try {
    // A malha exige endereço decomposto: resolve cidade/UF/bairro antes. A
    // cadeia de `resolveAddressByZip` já cobre RTE → ViaCEP → BrasilAPI.
    const endereco = await resolveAddressByZip(zip);
    const data = await hallsByDestinationAddress({
      endereco: {
        zipCode: zip,
        city: endereco.city,
        state: endereco.state,
        district: endereco.district,
      },
      cnpjs,
    });
    return {
      zipCode: zip,
      ...extraiMalha(data),
      address: endereco,
      source: "unittocity" as const,
    };
  } catch (error) {
    // Malha indisponível não deve impedir a cotação — retorna indeterminado.
    // O motivo vai para o log; o cliente recebe só o código estável, porque o
    // texto de um erro interno pode carregar caminho de arquivo ou de tabela.
    log.warn("[rodonaves-api] malha unittocity indisponivel", {
      zipCode: zip,
      motivo: error instanceof Error ? error.message : String(error),
    });
    return {
      zipCode: zip,
      covered: null,
      unitCode: null,
      unitName: null,
      ibgeCityCode: null,
      halls: [],
      source: "indisponivel" as const,
      reason: "COVERAGE_INDISPONIVEL",
    };
  }
}

/**
 * Cliente admin sob demanda. Sem `SUPABASE_URL`/service role nao ha banco:
 * quem chama trata o `null` e segue com o comportamento anterior.
 */
function clienteAdmin(): SupabaseAdmin | null {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return null;
  return createClient(supabaseUrl, serviceKey);
}

async function idDoRodonaves(
  supabase: SupabaseAdmin,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("transportadoras")
    .select("id")
    .eq("codigo_integracao", "rodonaves")
    .maybeSingle();
  if (error) return null;
  return (data?.id as string | undefined) ?? null;
}

/**
 * Etapa 091 — le a cobertura gravada em `malha_cep` (validade de 90 dias).
 * Best-effort: qualquer erro devolve `null` e a consulta segue para a API.
 */
async function lerMalhaDoBanco(zip: string): Promise<MalhaAtendida | null> {
  const supabase = clienteAdmin();
  if (!supabase) return null;
  try {
    const transportadoraId = await idDoRodonaves(supabase);
    if (!transportadoraId) return null;
    const { data, error } = await supabase
      .from("malha_cep")
      .select(
        "cep_inicial, setor, halls, codigo_ibge, atendido, consultado_em, unidades_transportadora(codigo, nome)",
      )
      .eq("transportadora_id", transportadoraId)
      .eq("cep_inicial", zip)
      .eq("cep_final", zip)
      .maybeSingle();
    if (error || !data) return null;
    if (malhaVencida(data.consultado_em as string | null)) return null;
    // O join volta como lista quando o embed nao e 1:1.
    const relacao = data.unidades_transportadora as unknown as
      | { codigo: string | null; nome: string | null }
      | Array<{ codigo: string | null; nome: string | null }>
      | null;
    const unidade = Array.isArray(relacao) ? relacao[0] ?? null : relacao;
    return coberturaDoRegistro(
      {
        cep_inicial: data.cep_inicial as string,
        setor: (data.setor as string | null) ?? null,
        halls: (data.halls as string[] | null) ?? null,
        codigo_ibge: (data.codigo_ibge as string | null) ?? null,
        atendido: Boolean(data.atendido),
      },
      unidade?.codigo ? { codigo: unidade.codigo, nome: unidade.nome } : null,
    );
  } catch (error) {
    log.warn("[rodonaves-api] malha_cep indisponivel na leitura", {
      zip,
      motivo: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Etapa 091 — grava a cobertura consultada em `malha_cep` (unidade + faixa do
 * CEP). Best-effort: falha de gravacao nunca derruba a cotacao.
 */
async function gravarMalhaNoBanco(zip: string, cobertura: MalhaAtendida): Promise<void> {
  const registro = registroDaMalha({ cep: zip, cobertura });
  if (!registro) return;
  const supabase = clienteAdmin();
  if (!supabase) return;
  try {
    const transportadoraId = await idDoRodonaves(supabase);
    if (!transportadoraId) return;
    const unidade = unidadeDaMalha(cobertura);
    let unidadeId: string | null = null;
    if (unidade) {
      const { data: existente } = await supabase
        .from("unidades_transportadora")
        .select("id")
        .eq("transportadora_id", transportadoraId)
        .eq("codigo", unidade.codigo)
        .maybeSingle();
      unidadeId = (existente?.id as string | undefined) ?? null;
      if (!unidadeId) {
        const { data: criada } = await supabase
          .from("unidades_transportadora")
          .insert({
            transportadora_id: transportadoraId,
            codigo: unidade.codigo,
            nome: unidade.nome,
          })
          .select("id")
          .maybeSingle();
        unidadeId = (criada?.id as string | undefined) ?? null;
      }
    }
    const { error } = await supabase.from("malha_cep").upsert(
      {
        transportadora_id: transportadoraId,
        unidade_id: unidadeId,
        cep_inicial: registro.cep_inicial,
        cep_final: registro.cep_final,
        setor: registro.setor,
        halls: registro.halls,
        codigo_ibge: registro.codigo_ibge,
        atendido: registro.atendido,
        origem: "api",
        consultado_em: registro.consultado_em,
      },
      { onConflict: "transportadora_id,cep_inicial,cep_final" },
    );
    if (error) {
      log.warn("[rodonaves-api] falha ao gravar malha_cep", { zip, erro: error.message });
    }
  } catch (error) {
    log.warn("[rodonaves-api] malha_cep indisponivel na gravacao", {
      zip,
      motivo: error instanceof Error ? error.message : String(error),
    });
  }
}

/** TTL da cobertura: a malha muda pouco, e cotar custa mais que ler o cache. */
const COBERTURA_TTL_SEGUNDOS = 7 * 24 * 3600;

/**
 * Cobertura com cache (etapa 048). A consulta de malha exige resolver o CEP e
 * chamar o unittocity; sem cache cada cotacao pagaria duas chamadas extras.
 * `covered === null` (malha indisponivel) nao entra no cache.
 */
async function coberturaDoDestino(rawZip: string, cnpj: string) {
  const zip = String(rawZip ?? "").replace(/\D/g, "");
  const chave = `rte_cobertura_${zip}_${cnpj}`;
  // Etapa 091: banco primeiro (milissegundos); Redis e API depois.
  const doBanco = zip.length === 8 ? await lerMalhaDoBanco(zip) : null;
  if (doBanco) {
    return { zipCode: zip, ...doBanco, source: "banco" as const };
  }
  const redis = getRedisClient();
  if (redis) {
    const cache = await redis.get(chave);
    if (cache) return cache as Awaited<ReturnType<typeof checkCoverage>>;
  }
  const cobertura = await checkCoverage(zip, cnpj ? [cnpj] : []);
  if (cobertura.covered !== null) {
    // Grava o que voltou da API; falha nao muda a resposta da cotacao.
    await gravarMalhaNoBanco(zip, cobertura);
  }
  if (redis && cobertura.covered !== null) {
    await redis.set(chave, cobertura, { ex: COBERTURA_TTL_SEGUNDOS });
  }
  return cobertura;
}

// ==========================================
// R7 — HEALTH CHECK DOS GATEWAYS
// ==========================================
const HEALTH_TARGETS: Array<{ name: string; base: string; path: string }> = [
  { name: "tracking", base: TRACKING_GATEWAY, path: "/api/healthcheck" },
  // QUOTATION_GATEWAY e CUSTOMER_GATEWAY só publicam o healthcheck em
  // `/webapi/healthcheck` (docs/ANALISE_API_RODONAVES.md, endpoints 12 e 13).
  // `/api/healthcheck` nesses hosts responde 404 — o que passava como "online"
  // porque qualquer status HTTP conta, medindo a latência de uma rota errada.
  { name: "quotation", base: QUOTATION_GATEWAY, path: "/webapi/healthcheck" },
  { name: "pickup", base: PICKUP_GATEWAY, path: "/api/healthcheck" },
  { name: "customer", base: CUSTOMER_GATEWAY, path: "/webapi/healthcheck" },
  {
    name: "selfattendance",
    base: SELFATTENDANCE_GATEWAY,
    path: "/webapi/healthcheck",
  },
  { name: "unittocity", base: UNITTOCITY_GATEWAY, path: "/api/healthcheck" },
  { name: "payments", base: PAYMENTS_GATEWAY, path: "/api/healthcheck" },
  // `dne` saiu daqui: `dne-apigateway.rte.com.br` não resolve em DNS (NXDOMAIN,
  // medido em 2026-12-06) e nenhuma capability usa esse gateway — ver
  // resolveAddressByZip, que já vai por selfattendance → ViaCEP → BrasilAPI.
  // Mantê-lo pintava um "offline" permanente no painel e ruído no SLO.
];

/**
 * Persiste o resultado do health-check. Falhas de persistência jamais devem
 * derrubar o health-check em si — são apenas logadas.
 */
async function persistHealth(
  checks: Array<{
    gateway: string;
    online: boolean;
    httpStatus: number;
    latencyMs: number;
    error?: string;
  }>,
  checkedAt: string,
): Promise<boolean> {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) return false;

    const supabase = createClient(supabaseUrl, serviceKey);
    const { error } = await supabase.from("rte_gateway_health").insert(
      checks.map((c) => ({
        gateway: c.gateway,
        online: c.online,
        http_status: c.httpStatus,
        latency_ms: c.latencyMs,
        error_message: c.error ?? null,
        checked_at: checkedAt,
      })),
    );
    if (error) {
      log.error("[rodonaves-api] persistHealth failed:", { error: error.message });
      return false;
    }
    return true;
  } catch (error) {
    log.error("[rodonaves-api] persistHealth exception:", {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

async function healthAll(persist = false) {
  const checks = await Promise.all(
    HEALTH_TARGETS.map(async (target) => {
      const startedAt = Date.now();
      try {
        const res = await fetchWithTimeout(
          target.base,
          `${target.base}${target.path}`,
          { method: "GET" },
        );
        await res.text();
        return {
          gateway: target.name,
          // Qualquer resposta HTTP (inclusive 401/404) prova que o gateway está
          // no ar; só falha de conexão/DNS/timeout caracteriza indisponibilidade.
          online: res.status > 0,
          httpStatus: res.status,
          latencyMs: Date.now() - startedAt,
        };
      } catch (error) {
        return {
          gateway: target.name,
          online: false,
          httpStatus: 0,
          latencyMs: Date.now() - startedAt,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    }),
  );

  const online = checks.filter((c) => c.online).length;
  const checkedAt = new Date().toISOString();
  const persisted = persist ? await persistHealth(checks, checkedAt) : false;

  return {
    checkedAt,
    online,
    offline: checks.length - online,
    total: checks.length,
    persisted,
    gateways: checks,
  };
}

// ==========================================
// TRACKING GATEWAY ACTIONS
// ==========================================

function trackShipment(p: Record<string, unknown>) {
  return apiGet(TRACKING_GATEWAY, "/api/v1/tracking", {
    TaxIdRegistration: p.taxIdRegistration as string,
    InvoiceNumber: p.invoiceNumber as string,
    InvoiceKey: p.invoiceKey as string,
    ProtocolNumber: p.protocolNumber as string,
    CTeNumber: p.cTeNumber as number,
    IsCustomerPortal: p.isCustomerPortal as boolean,
  });
}

function trackBatch(p: Record<string, unknown>) {
  return apiGet(TRACKING_GATEWAY, "/api/v1/tracking/batch", {
    TaxIdRegistration: p.taxIdRegistration as string,
    StartDate: p.startDate as string,
    EndDate: p.endDate as string,
    Page: p.page as number,
    AmountByPage: p.amountByPage as number,
    OperationType: p.operationType as number,
  });
}

// NEW: Batch with pagination metadata (amountPages, totalRegisters).
// batchPagination responde 403 no nosso escopo; o lote simples responde os
// mesmos registros (sem os totais de página).
function trackBatchPagination(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(TRACKING_GATEWAY, "/api/v1/tracking/batchPagination", {
        TaxIdRegistration: p.taxIdRegistration as string,
        StartDate: p.startDate as string,
        EndDate: p.endDate as string,
        Page: p.page as number,
        AmountByPage: p.amountByPage as number,
        OperationType: p.operationType as number,
        CTeNumber: p.cTeNumber as number,
      }),
    {
      fallback: "track-batch",
      note: "batchPagination responde 403: registros devolvidos sem os totais de página.",
    },
    () => trackBatch(p),
  );
}

// NEW: Batch by params (no date required)
function trackBatchByParams(p: Record<string, unknown>) {
  return apiGet(TRACKING_GATEWAY, "/api/v1/tracking/batchpaginationbyparms", {
    TaxIdRegistration: p.taxIdRegistration as string,
    CTeNumber: p.cTeNumber as number,
    InvoiceNumber: p.invoiceNumber as string,
    ProtocolNumber: p.protocolNumber as string,
    Page: p.page as number,
  });
}

function trackingSteps(p: Record<string, unknown>) {
  return apiGet(TRACKING_GATEWAY, "/api/v1/tracking/trackingSteps", {
    TaxIdRegistration: p.taxIdRegistration as string,
    InvoiceNumber: p.invoiceNumber as string,
    InvoiceKey: p.invoiceKey as string,
    ProtocolNumber: p.protocolNumber as string,
    CTeNumber: p.cTeNumber as number,
    IsCustomerPortal: p.isCustomerPortal as boolean,
  });
}

/** Teto de páginas por janela: 20 × 50 = 1.000 fretes. */
const MAX_PAGINAS_POR_JANELA = 50;

interface VarreduraDeJanela {
  readonly resumo: ResumoJanela;
  readonly fretes: FreteDoLote[];
}

/**
 * Etapa 052 — uma janela do rastreio em lote, com paginação segura.
 *
 * Página cheia significa corte (o portal trunca), então a janela é dividida ao
 * meio e refeita; página que repete frete já visto significa que o portal
 * ignorou o `Page` e a varredura para ali, em vez de girar em falso.
 */
async function varrerJanelaDeRastreio(
  base: {
    taxIdRegistration: string;
    operationType?: number;
    amountByPage: number;
  },
  janela: Janela,
  chavesVistas: Set<string>,
  profundidade = 0,
): Promise<VarreduraDeJanela> {
  let fretesLidos: FreteDoLote[] = [];
  let paginas = 0;
  let cortada = false;
  let repetida = false;

  for (let page = 1; page <= MAX_PAGINAS_POR_JANELA; page++) {
    // `batchPagination` responde 403 neste escopo; `batchByOccurrenceDate` é a
    // rota liberada com os mesmos parâmetros (e é a que a etapa 055 usa).
    const resposta = await trackBatchByOccurrenceDate({
      taxIdRegistration: base.taxIdRegistration,
      startDate: janela.inicio,
      endDate: janela.fim,
      page,
      amountByPage: base.amountByPage,
      operationType: base.operationType,
    });
    const fretes = fretesDoLote(resposta);
    paginas += 1;
    if (paginaRepetida(chavesVistas, fretes)) {
      repetida = true;
      break;
    }
    for (const frete of fretes) chavesVistas.add(frete.chave);
    fretesLidos = fretesLidos.concat(fretes);
    if (fretes.length < base.amountByPage) break;
    cortada = true;
  }

  if (cortada && profundidade < PROFUNDIDADE_MAXIMA) {
    const metades = dividirJanela(janela);
    if (metades) {
      // Refaz a janela em duas: os fretes da página cheia seriam contados duas
      // vezes e a janela menor é quem diz o total confiável.
      const resultados: VarreduraDeJanela[] = [];
      for (const metade of metades) {
        resultados.push(
          await varrerJanelaDeRastreio(base, metade, chavesVistas, profundidade + 1),
        );
      }
      const fretesDasMetades = resultados.flatMap((r) => r.fretes);
      return {
        resumo: {
          inicio: janela.inicio,
          fim: janela.fim,
          paginas: resultados.reduce((t, r) => t + r.resumo.paginas, 0),
          fretes: fretesDasMetades.length,
          cortada: true,
          repetida: resultados.some((r) => r.resumo.repetida),
        },
        fretes: fretesDasMetades,
      };
    }
  }

  if (cortada) {
    log.warn("[rodonaves-api] Janela cortada sem poder dividir mais", {
      inicio: janela.inicio,
      fim: janela.fim,
      paginas,
    });
  }
  return {
    resumo: {
      inicio: janela.inicio,
      fim: janela.fim,
      paginas,
      fretes: fretesLidos.length,
      cortada,
      repetida,
    },
    fretes: fretesLidos,
  };
}

/**
 * Etapa 052/055/056 — varredura do rastreio em lote por janelas de um dia.
 *
 * `mesAMes` existe para a carga histórica (etapa 056): parte de janelas
 * mensais e deixa a divisão automática chegar ao dia quando a resposta vier
 * cortada.
 */
async function varreduraDoRastreio(p: Record<string, unknown>) {
  const janelaUnica =
    typeof p.startDate === "string" && typeof p.endDate === "string"
      ? [{ inicio: p.startDate, fim: p.endDate }]
      : janelasDiarias(String(p.startDate ?? ""), String(p.endDate ?? ""));
  const janelas = janelaUnica;
  const base = {
    taxIdRegistration: p.taxIdRegistration as string,
    operationType: typeof p.operationType === "number" ? p.operationType : undefined,
    amountByPage:
      typeof p.amountByPage === "number"
        ? p.amountByPage
        : AMOUNT_BY_PAGE_PEQUENO,
  };
  const chavesVistas = new Set<string>();
  const resumos: ResumoJanela[] = [];
  const fretes: FreteDoLote[] = [];
  for (const janela of janelas) {
    const resultado = await varrerJanelaDeRastreio(base, janela, chavesVistas);
    resumos.push(resultado.resumo);
    fretes.push(...resultado.fretes);
    log.info("[rodonaves-api] Janela de rastreio lida", {
      ...resultado.resumo,
    });
  }
  const resumo = resumoDaVarredura(resumos);
  log.info("[rodonaves-api] Varredura de rastreio concluída", resumo);
  return {
    success: true,
    ...resumo,
    janelas: resumos,
    fretes,
  };
}

/**
 * Etapa 054 — registra como pendência todo frete do lote que não tem entrega
 * nem envio no sistema. Reexecutar a varredura só atualiza `ultima_deteccao`:
 * o que a operação já vinculou ou ignorou não volta para a fila.
 */
async function registrarFretesAvulsos(
  supabase: SupabaseAdmin,
  fretes: readonly FreteDoLote[],
): Promise<{ semPedido: number; comSugestao: number }> {
  if (fretes.length === 0) return { semPedido: 0, comSugestao: 0 };

  const { data: transportadora, error: erroTransportadora } = await supabase
    .from("transportadoras")
    .select("id")
    .eq("codigo_integracao", "rodonaves")
    .maybeSingle();
  if (erroTransportadora) throw erroTransportadora;
  if (!transportadora?.id) {
    log.warn("[rodonaves-api] Rodonaves sem cadastro: fretes avulsos ignorados");
    return { semPedido: 0, comSugestao: 0 };
  }
  const transportadoraId = transportadora.id as string;

  const naoVazios = (valores: Array<string | null | undefined>) => [
    ...new Set(
      valores.filter((valor): valor is string => !!valor && valor.trim() !== ""),
    ),
  ];

  const protocolos = naoVazios(fretes.map((f) => f.protocolo));
  const ctes = naoVazios(fretes.map((f) => f.cte));
  const nfs = naoVazios(fretes.map((f) => f.nf));
  const documentos = naoVazios(fretes.map((f) => f.destinatarioDocumento));

  const conhecidos = {
    protocolos: new Set<string>(),
    ctes: new Set<string>(),
    nfs: new Set<string>(nfs.map(nfNormalizada)),
  };

  const lerEnvios = async (
    campo: "protocolo" | "numero_cte" | "chave_cte",
    valores: string[],
  ) => {
    if (valores.length === 0) return [];
    const { data, error } = await supabase
      .from("envios_transportadora")
      .select("protocolo, numero_cte, chave_cte")
      .eq("transportadora_id", transportadoraId)
      .in(campo, valores);
    if (error) throw error;
    return (data ?? []) as Array<{
      protocolo: string | null;
      numero_cte: string | null;
      chave_cte: string | null;
    }>;
  };

  const envios = [
    ...(await lerEnvios("protocolo", protocolos)),
    ...(await lerEnvios("numero_cte", ctes)),
    ...(await lerEnvios("chave_cte", ctes)),
  ];
  for (const envio of envios) {
    if (envio.protocolo) conhecidos.protocolos.add(envio.protocolo);
    if (envio.numero_cte) conhecidos.ctes.add(envio.numero_cte);
    if (envio.chave_cte) conhecidos.ctes.add(envio.chave_cte);
  }

  const documentoDa = (entrega: Record<string, unknown>): string | null => {
    const cliente = Array.isArray(entrega.clientes)
      ? (entrega.clientes[0] as { cnpj?: string } | undefined)
      : (entrega.clientes as { cnpj?: string } | undefined);
    return cliente?.cnpj ?? null;
  };

  const entregas: Array<Record<string, unknown>> = [];
  const nfsConsultadas = naoVazios([...nfs, ...nfs.map(nfNormalizada)]);
  if (nfsConsultadas.length > 0) {
    const { data, error } = await supabase
      .from("entregas")
      .select("id, nf_remessa, clientes(cnpj)")
      .in("nf_remessa", nfsConsultadas);
    if (error) throw error;
    entregas.push(...((data ?? []) as Array<Record<string, unknown>>));
  }

  // A RTE manda o documento só com dígitos; o cadastro costuma guardar
  // pontuado, então as duas formas são consultadas.
  const variacoesDocumento = naoVazios(
    documentos.flatMap((documento) => [
      documento,
      documentoFormatado(documento) ?? "",
    ]),
  );
  if (variacoesDocumento.length > 0) {
    const { data: clientes, error: erroClientes } = await supabase
      .from("clientes")
      .select("id")
      .in("cnpj", variacoesDocumento);
    if (erroClientes) throw erroClientes;
    const ids = ((clientes ?? []) as Array<{ id: string }>).map((c) => c.id);
    if (ids.length > 0) {
      const { data, error } = await supabase
        .from("entregas")
        .select("id, nf_remessa, clientes(cnpj)")
        .in("cliente_id", ids);
      if (error) throw error;
      entregas.push(...((data ?? []) as Array<Record<string, unknown>>));
    }
  }

  const candidatas: CandidataEntrega[] = [];
  const idsVistos = new Set<string>();
  for (const entrega of entregas) {
    const id = String(entrega.id);
    if (idsVistos.has(id)) continue;
    idsVistos.add(id);
    const nfRemessa = (entrega.nf_remessa as string | null) ?? null;
    candidatas.push({ id, nfRemessa, documento: documentoDa(entrega) });
    if (nfRemessa) conhecidos.nfs.add(nfNormalizada(nfRemessa));
  }

  const avulsos = fretes.filter((frete) => freteNaoVinculado(frete, conhecidos));
  const agora = new Date().toISOString();
  const linhas = linhasDeFretesAvulsos(transportadoraId, avulsos, candidatas).map(
    (linha) => ({ ...linha, ultima_deteccao: agora }),
  );
  if (linhas.length > 0) {
    const { error } = await supabase
      .from("fretes_sem_pedido")
      .upsert(linhas, { onConflict: "transportadora_id,chave" });
    if (error) throw error;
  }
  const comSugestao = linhas.filter((linha) => linha.sugestao_entrega_id).length;
  log.info("[rodonaves-api] Fretes sem pedido registrados", {
    semPedido: linhas.length,
    comSugestao,
  });
  return { semPedido: linhas.length, comSugestao };
}

/**
 * Etapa 056 — carga histórica. Varre a operação desde out/2022 **um mês por
 * execução**, para não estourar o tempo da edge function nem o limite de
 * chamadas da RTE: o chamador pede `mes` e recebe `proximoMes` para continuar.
 * Cada janela diária usa `AmountByPage` pequeno (etapa 052) e o que não tem
 * pedido entra em `fretes_sem_pedido` (etapa 054) — o painel então mostra
 * histórico completo e a fila de fretes sem dono.
 */
async function backfillDoHistorico(
  supabase: SupabaseAdmin,
  params: Record<string, unknown>,
  cnpjDefault: string,
): Promise<Record<string, unknown>> {
  const mes = mesValido(
    typeof params.mes === "string" ? params.mes : null,
  ) ?? MES_INICIAL_HISTORICO;
  const janela = janelaDoMes(mes);
  if (!janela) throw new Error(`Mês inválido para a carga histórica: ${params.mes}`);

  const todas = janelasDiarias(janela.inicio, janela.fim);
  const limite =
    typeof params.limiteJanelas === "number" && params.limiteJanelas > 0
      ? Math.min(Math.round(params.limiteJanelas), 90)
      : todas.length;
  // Limite de chamadas: cada janela diária é uma chamada (mais subdivisões
  // quando vem cortada). O excedente volta como `continuaEm` para a próxima
  // execução, em vez de a carga morrer no meio sem relatório.
  const janelas = todas.slice(0, limite);

  const taxIdRegistration =
    typeof params.cnpjRemetente === "string" && params.cnpjRemetente.trim()
      ? params.cnpjRemetente.trim()
      : cnpjDefault;
  const resumos: ResumoJanela[] = [];
  const fretes: FreteDoLote[] = [];
  for (const dia of janelas) {
    const parte = await varreduraDoRastreio({
      taxIdRegistration,
      startDate: dia.inicio,
      endDate: dia.fim,
      amountByPage: params.amountByPage,
    });
    resumos.push(...parte.janelas);
    fretes.push(...parte.fretes);
  }

  const pendentes = await registrarFretesAvulsos(supabase, fretes);
  const afetados = identificadoresAfetados(fretes);
  const ultima = janelas[janelas.length - 1];
  const restantes = todas.length - janelas.length;
  const resumo = resumoDaVarredura(resumos);
  log.info("[rodonaves-api] Carga histórica concluída", {
    mes,
    ...resumo,
    ctes: afetados.ctes.size,
    ...pendentes,
  });
  return {
    success: true,
    mes,
    proximoMes: proximoMes(mes),
    janelasVarridas: janelas.length,
    restantes,
    continuaEm: restantes > 0 ? ultima?.fim ?? null : null,
    ctesImportados: afetados.ctes.size,
    protocolos: afetados.protocolos.size,
    nfs: afetados.nfs.size,
    fretesSemPedido: pendentes.semPedido,
    fretesComSugestao: pendentes.comSugestao,
    ...resumo,
    resumos,
  };
}

// NEW: Batch by occurrence date
function trackBatchByOccurrenceDate(p: Record<string, unknown>) {
  return apiGet(TRACKING_GATEWAY, "/api/v1/tracking/batchByOccurrenceDate", {
    TaxIdRegistration: p.taxIdRegistration as string,
    StartDate: p.startDate as string,
    EndDate: p.endDate as string,
    Page: p.page as number,
    AmountByPage: p.amountByPage as number,
    OperationType: p.operationType as number,
    CTeNumber: p.cTeNumber as number,
  });
}

// DELIVERY RECEIPTS
function getDeliveryProof(p: Record<string, unknown>) {
  return apiGet(TRACKING_GATEWAY, "/api/v1/deliveryreceipt", {
    TaxIdRegistration: p.taxIdRegistration as string,
    InvoiceNumber: p.invoiceNumber as string,
    InvoiceKey: p.invoiceKey as string,
    ProtocolNumber: p.protocolNumber as string,
    CTeNumber: p.cTeNumber as number,
  });
}

// NEW: High-quality delivery receipt (without image compression).
// Rota bloqueada: cai para o comprovante padrão, que é liberado.
function getDeliveryProofHQ(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(
        TRACKING_GATEWAY,
        "/api/v1/deliveryreceipt/withoutImageCompression",
        {
          TaxIdRegistration: p.taxIdRegistration as string,
          InvoiceNumber: p.invoiceNumber as string,
          InvoiceKey: p.invoiceKey as string,
          ProtocolNumber: p.protocolNumber as string,
          CTeNumber: p.cTeNumber as number,
        },
      ),
    {
      fallback: "delivery-proof",
      note: "Comprovante sem compressão responde 403: devolvido o comprovante padrão.",
    },
    () => getDeliveryProof(p),
  );
}

function getDeliveryInfo(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(TRACKING_GATEWAY, "/api/v1/deliveryreceipt/deliveryInformation", {
        TaxIdRegistration: p.taxIdRegistration as string,
        InvoiceNumber: p.invoiceNumber as string,
        InvoiceKey: p.invoiceKey as string,
        ProtocolNumber: p.protocolNumber as string,
        CTeNumber: p.cTeNumber as number,
      }),
    {
      fallback: "tracking-steps",
      note: "deliveryInformation responde 403: destino detalhado pelas etapas de rastreio.",
    },
    () =>
      trackingSteps({
        taxIdRegistration: p.taxIdRegistration,
        invoiceNumber: p.invoiceNumber,
        invoiceKey: p.invoiceKey,
        protocolNumber: p.protocolNumber,
        cTeNumber: p.cTeNumber,
      }),
  );
}

// NEW: Batch delivery receipts → returns S3 zip URL.
// receipt-key-list responde 403: com protocolos informados, os comprovantes
// são obtidos pela rota de protocolos liberada.
function getDeliveryReceiptBatch(p: Record<string, unknown>) {
  const protocols = Array.isArray(p.protocols) ? (p.protocols as string[]) : [];
  return withFallback(
    () =>
      apiMutate(
        TRACKING_GATEWAY,
        "POST",
        "/api/v1/deliveryreceipt/receipt-key-list",
        p.body,
      ),
    {
      fallback: protocols.length ? "delivery-receipt-by-protocols" : "local",
      note: protocols.length
        ? "receipt-key-list responde 403: comprovantes obtidos por protocolo."
        : "receipt-key-list responde 403 e exige liberação comercial da RTE.",
    },
    protocols.length
      ? () => getDeliveryReceiptByProtocols({ protocols })
      : undefined,
  );
}

// NEW: Batch delivery receipts by protocols array.
// A rota em lote responde 403 neste escopo: cada protocolo é consultado
// individualmente no comprovante liberado, com no máximo 5 chamadas paralelas.
function getDeliveryReceiptByProtocols(p: Record<string, unknown>) {
  const protocols = (p.protocols as string[]) ?? [];
  return withFallback(
    async () => {
      const qs = new URLSearchParams();
      protocols.forEach((proto) => qs.append("requestProtocols", proto));
      const token = await getToken(TRACKING_GATEWAY);
      const res = await safeFetch(
        `${TRACKING_GATEWAY}/api/v1/deliveryreceipt/batchdeliveryreceiptsbyprotocols?${qs}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) {
        const body = await res.text();
        log.error(
          "[rodonaves-api] Falha ao buscar comprovantes por protocolos:",
          {
            status: res.status,
            body: body.slice(0, 500),
          },
        );
        if (res.status === 403) {
          throw new RTEError(
            "Falha ao buscar comprovantes por protocolos",
            classifyStatus(res.status),
            res.status,
            TRACKING_GATEWAY,
          );
        }
        throw new Error("Falha ao buscar comprovantes por protocolos");
      }
      return res.json();
    },
    {
      fallback: "delivery-proof",
      note: "batchdeliveryreceiptsbyprotocols responde 403: comprovantes buscados um a um.",
    },
    async () => {
      const receipts = await mapWithLimit(protocols, 5, async (protocol) => {
        try {
          return await getDeliveryProof({ ...p, protocolNumber: protocol });
        } catch (error) {
          return {
            protocolNumber: protocol,
            _error: error instanceof Error ? error.message : String(error),
          };
        }
      });
      return { data: receipts, _requested: protocols.length };
    },
  );
}

/**
 * Etapa 066: comprovantes que a RTE bloqueou na entrega e ninguem voltou a
 * pedir. Lista o que ainda esta na janela de retentativa e o que ja virou
 * pendencia para o operador.
 */
async function listarComprovantesPendentes(supabase: SupabaseAdmin) {
  const desde = new Date(Date.now() - JANELA_DE_BUSCA_DIAS * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("entregas")
    .select(
      "id, numero_entrega, nf_remessa, data_entrega_efetiva, recebedor, clientes(razao_social), transportadoras!inner(codigo_integracao)",
    )
    .eq("transportadoras.codigo_integracao", "rodonaves")
    .eq("status", "entregue")
    .is("comprovante_entrega_url", null)
    .is("deleted_at", null)
    .not("data_entrega_efetiva", "is", null)
    .gte("data_entrega_efetiva", desde)
    .order("data_entrega_efetiva", { ascending: false })
    .limit(300);
  if (error) {
    throw new RTEError(
      "Falha ao listar comprovantes pendentes",
      "RTE_UPSTREAM_ERROR",
      502,
      TRACKING_GATEWAY,
    );
  }
  const hoje = new Date();
  const { tentar, pendentes } = classificarSemComprovante(
    (data ?? []) as unknown as EntregaSemComprovante[],
    hoje,
  );
  const resumir = (entrega: EntregaSemComprovante) => ({
    entregaId: entrega.id,
    numeroEntrega: entrega.numero_entrega,
    nfRemessa: entrega.nf_remessa,
    recebedor: entrega.recebedor ?? null,
    cliente: nomeDoCliente(entrega),
    descricao: descricaoDaPendencia(entrega, hoje),
  });
  return {
    tentar: tentar.map(resumir),
    pendentes: pendentes.map(resumir),
    _janelaBuscaDias: JANELA_DE_BUSCA_DIAS,
  };
}

/**
 * Etapa 066: pede de novo o comprovante de entregas que ficaram sem prova.
 * Usa o mesmo caminho da etapa 065 (salvar, linkar e auditar); o limite existe
 * para uma execucao nao segurar o gateway da RTE.
 */
/**
 * Etapa 067: compara o recebedor que o OCR extraiu com o recebedor do evento.
 * Sem extracao o resultado e `sem_extracao` — nao inventa nome nem marca a
 * entrega como validada; a divergencia fica registrada para auditoria.
 */
/**
 * Etapa 079: persiste na nossa coleta o que a RTE devolveu na consulta.
 * Usa so colunas existentes (`motorista_nome`, `veiculo_placa`, `payload`);
 * falha de gravacao nao derruba a consulta — o operador ainda ve os dados.
 */
async function registrarConsultaDaColeta(
  supabase: SupabaseAdmin | null,
  coletaId: string,
  resultado: unknown,
): Promise<void> {
  if (!supabase) return;
  const dados = dadosDaColetaRte(resultado);
  const { data: atual } = await supabase
    .from("coletas")
    .select("payload")
    .eq("id", coletaId)
    .maybeSingle();

  const payloadAnterior =
    atual?.payload && typeof atual.payload === "object"
      ? (atual.payload as Record<string, unknown>)
      : {};

  const patch: Record<string, unknown> = {
    payload: {
      ...payloadAnterior,
      consulta_rte: resultado,
      // Marca da consulta: o cron usa para nao repetir a chamada paga antes do
      // intervalo (etapa 079 item 1).
      consulta_rte_em: new Date().toISOString(),
    },
  };
  if (dados.motorista) patch.motorista_nome = dados.motorista;
  if (dados.placa) patch.veiculo_placa = dados.placa;

  const { error } = await supabase
    .from("coletas")
    .update(patch)
    .eq("id", coletaId);
  if (error) {
    log.warn("[rodonaves-api] Falha ao registrar consulta da coleta", {
      coletaId,
      message: error.message,
    });
  }
}

/**
 * Etapa 079 item 1: o cron visita as coletas de hoje e de amanha que tem
 * protocolo na RTE e consulta `getpickupbyprotocol` — e assim que motorista,
 * placa e horario limite aparecem sem ninguem abrir a tela. A regra de quando
 * consultar (protocolo valido + intervalo de 3 h) fica em
 * `_shared/coletasConsultaRte.ts`; o teto por rodada protege a cota da RTE.
 * Falha em uma coleta nao derruba as outras nem o rastreio das entregas.
 */
async function consultarColetasDoDia(
  supabase: SupabaseAdmin | null,
  agora: Date = new Date(),
): Promise<{ consultadas: number; erros: number }> {
  if (!supabase) return { consultadas: 0, erros: 0 };
  const { inicio, fim } = janelaDeColetas(agora);
  const { data: coletas, error } = await supabase
    .from("coletas")
    .select(
      "id, protocolo_cotacao, status, data_prevista_coleta, payload, transportadoras!inner(codigo_integracao)",
    )
    .eq("transportadoras.codigo_integracao", "rodonaves")
    .is("deleted_at", null)
    .in("status", ["solicitada", "confirmada", "em_transito"])
    .gte("data_prevista_coleta", inicio)
    .lte("data_prevista_coleta", fim)
    .limit(LIMITE_CONSULTAS_POR_RODADA * 3);

  if (error) {
    log.warn("[rodonaves-api] Falha ao listar coletas para consulta", {
      message: error.message,
    });
    return { consultadas: 0, erros: 1 };
  }

  let consultadas = 0;
  let erros = 0;
  for (const coleta of coletas ?? []) {
    if (consultadas >= LIMITE_CONSULTAS_POR_RODADA) break;
    if (!precisaConsultarColeta(coleta, agora)) continue;
    const protocolo = protocoloDaColeta(coleta);
    if (protocolo === null) continue;
    try {
      const resposta = await getPickupByProtocol(protocolo);
      await registrarConsultaDaColeta(supabase, coleta.id, resposta);
      consultadas += 1;
    } catch (erro) {
      erros += 1;
      log.warn("[rodonaves-api] Consulta da coleta falhou no cron", {
        coleta: coleta.id,
        protocolo,
        message: erro instanceof Error ? erro.message : String(erro),
      });
    }
  }
  if (consultadas > 0) {
    log.info("[rodonaves-api] Coletas consultadas no cron", {
      consultadas,
      erros,
    });
  }
  return { consultadas, erros };
}

/**
 * Etapa 076: a coleta nasceu na RTE — guarda o id de la e o protocolo que a
 * originou, para consultar/reagendar/cancelar sem redigitar na tela.
 * Falha de gravacao nao derruba a criacao (a RTE ja aceitou).
 */
async function registrarColetaCriada(
  supabase: SupabaseAdmin | null,
  coletaId: string,
  resultado: unknown,
): Promise<void> {
  if (!supabase) return;
  const dados = dadosDaColetaCriada(resultado);
  if (!coletaCriadaUtil(dados)) {
    log.warn("[rodonaves-api] Coleta criada sem id/protocolo na resposta", {
      coletaId,
    });
    return;
  }

  const { data: atual } = await supabase
    .from("coletas")
    .select("payload")
    .eq("id", coletaId)
    .maybeSingle();

  const payloadAnterior =
    atual?.payload && typeof atual.payload === "object"
      ? (atual.payload as Record<string, unknown>)
      : {};

  const patch: Record<string, unknown> = {
    payload: { ...payloadAnterior, coleta_criada_rte: resultado },
    status: "solicitada",
  };
  if (dados.idRte) patch.id_coleta_transportadora = dados.idRte;
  if (dados.protocolo) patch.protocolo_cotacao = dados.protocolo;

  const { error } = await supabase
    .from("coletas")
    .update(patch)
    .eq("id", coletaId);
  if (error) {
    log.warn("[rodonaves-api] Falha ao registrar coleta criada", {
      coletaId,
      message: error.message,
    });
  }
}

async function validarComprovanteDaEntrega(
  supabase: SupabaseAdmin,
  entregaId: string,
) {
  const { data: entrega, error } = await supabase
    .from("entregas")
    .select("id, recebedor, comprovante_entrega_url, ocr_data_extraida")
    .eq("id", entregaId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new RTEError(
      "Falha ao carregar a entrega para validacao",
      "RTE_UPSTREAM_ERROR",
      502,
      TRACKING_GATEWAY,
    );
  }
  if (!entrega) {
    throw new RTEError(
      "Entrega nao encontrada",
      "RTE_BAD_REQUEST",
      404,
      TRACKING_GATEWAY,
    );
  }
  if (!entrega.comprovante_entrega_url) {
    throw new RTEError(
      "Entrega sem comprovante para validar",
      "RTE_BAD_REQUEST",
      409,
      TRACKING_GATEWAY,
    );
  }

  const extraido =
    (entrega.ocr_data_extraida as Record<string, unknown> | null)
      ?.receiver_name ?? null;
  const resultado = compararRecebedor(
    typeof extraido === "string" ? extraido : null,
    entrega.recebedor,
  );
  const descricao = descricaoDaValidacao(resultado);
  const agora = new Date().toISOString();

  const { error: auditError } = await supabase
    .from("delivery_receipt_audit")
    .update({
      ocr_status: resultado.situacao,
      error_message:
        resultado.situacao === "divergente" ? descricao : null,
    })
    .eq("delivery_id", entregaId);

  if (auditError) {
    log.error("[rodonaves-api] Falha ao gravar auditoria da validacao:", {
      entregaId,
      erro: auditError.message,
    });
  }

  await supabase
    .from("entregas")
    .update({
      comprovante_audit_info: {
        situacao: resultado.situacao,
        descricao,
        motivos: resultado.motivos,
        validado_em: agora,
      },
    })
    .eq("id", entregaId);

  return {
    entregaId,
    situacao: resultado.situacao,
    descricao,
    motivos: resultado.motivos,
    validadoEm: agora,
    alerta: resultado.situacao === "divergente",
  };
}

async function repetirComprovantes(
  supabase: SupabaseAdmin,
  opcoes: { cnpjRemetente?: string; limite?: number; entregaIds?: string[] },
) {
  const cnpj = opcoes.cnpjRemetente || Deno.env.get("RODONAVES_CNPJ_REMETENTE") || "";
  const limite = Math.min(Math.max(opcoes.limite ?? 10, 1), 25);

  let alvos: EntregaSemComprovante[];
  if (opcoes.entregaIds?.length) {
    const { data, error } = await supabase
      .from("entregas")
      .select("id, numero_entrega, nf_remessa, data_entrega_efetiva")
      .in("id", opcoes.entregaIds.slice(0, limite));
    if (error) {
      throw new RTEError(
        "Falha ao carregar as entregas informadas",
        "RTE_UPSTREAM_ERROR",
        502,
        TRACKING_GATEWAY,
      );
    }
    alvos = (data ?? []) as unknown as EntregaSemComprovante[];
  } else {
    const fila = await listarComprovantesPendentes(supabase);
    alvos = fila.tentar
      .slice(0, limite)
      .map((item) => ({
        id: item.entregaId,
        numero_entrega: item.numeroEntrega,
        nf_remessa: item.nfRemessa,
        data_entrega_efetiva: null,
      }));
  }

  const resultados: Array<Record<string, unknown>> = [];
  for (const entrega of alvos) {
    if (!entrega.nf_remessa) {
      resultados.push({
        entregaId: entrega.id,
        estado: "sem_conteudo",
        motivo: "entrega sem NF de remessa",
      });
      continue;
    }
    const resultado = await guardarComprovanteDaEntrega(entrega.id, {
      buscarComprovante: async () =>
        (await getDeliveryProof({
          taxIdRegistration: cnpj,
          invoiceNumber: entrega.nf_remessa,
        })) as never,
      upload: (caminho, bytes, contentType) =>
        supabase.storage.from("documents").upload(caminho, bytes, { contentType, upsert: true }),
      urlAssinada: async (caminho) => {
        const { data } = await supabase.storage
          .from("documents")
          .createSignedUrl(caminho, 60 * 60 * 24 * 365);
        return data?.signedUrl ?? null;
      },
      registrarAuditoria: async (linha) =>
        await supabase.from("delivery_receipt_audit").insert(linha),
      atualizarEntrega: async (url) =>
        await supabase.from("entregas").update({ comprovante_entrega_url: url }).eq("id", entrega.id),
    });
    resultados.push({ entregaId: entrega.id, ...resultado });
  }

  const salvos = resultados.filter((r) => r.estado === "salvo").length;
  const bloqueados = resultados.filter((r) => r.estado === "bloqueado").length;
  return { resultados, salvos, bloqueados, tentados: resultados.length };
}

// NEW: OCCURRENCE RECEIPTS (3 endpoints)
function getOccurrenceReceipt(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(TRACKING_GATEWAY, "/api/v1/occurrencereceipt", {
        BillOfLadingId: p.billOfLadingId as number,
        OccurenceCode: p.occurrenceCode as string,
        LoadImageContent: p.loadImageContent as boolean,
      }),
    {
      fallback: "local",
      note: "occurrence-receipt responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function getOccurrenceReceiptList(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(TRACKING_GATEWAY, "/api/v1/occurrencereceipt/list", {
        BillOfLadingId: p.billOfLadingId as number,
        OccurenceCode: p.occurrenceCode as string,
        LoadImageContent: p.loadImageContent as boolean,
      }),
    {
      fallback: "local",
      note: "occurrence-receipt-list responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function getOccurrenceReceiptImageUrl(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(TRACKING_GATEWAY, "/api/v1/occurrencereceipt/imageurl", {
        BillOfLadingId: p.billOfLadingId as number,
        OccurenceCode: p.occurrenceCode as string,
        RemoveImageUrlExpire: p.removeImageUrlExpire as boolean,
      }),
    {
      fallback: "local",
      note: "occurrence-receipt-image responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

// ORDERS
// ordersbydaterangepagination responde 403: o período é lido pelo rastreio
// em lote (a doc oficial do MCP indica essa rota como alternativa).
function getOrders(p: Record<string, unknown>) {
  const hasRange = Boolean(p.startDate) && Boolean(p.endDate);
  return withFallback(
    () =>
      apiGet(TRACKING_GATEWAY, "/api/v1/orders/ordersbydaterangepagination", {
        TaxIdRegistration: p.taxIdRegistration as string,
        CustomerType: p.customerType as number,
        StartDate: p.startDate as string,
        EndDate: p.endDate as string,
        Page: p.page as number,
        AmountByPage: p.amountByPage as number,
        InvoiceNumber: p.invoiceNumber as string,
        CTeNumber: p.cTeNumber as number,
      }),
    {
      fallback: hasRange ? "track-batch" : "local",
      note: hasRange
        ? "orders responde 403: fretes do período listados pelo rastreio em lote."
        : "orders responde 403: informe startDate e endDate para listar pelo rastreio em lote.",
    },
    hasRange
      ? () =>
          trackBatch({
            taxIdRegistration: p.taxIdRegistration,
            startDate: p.startDate,
            endDate: p.endDate,
            page: p.page,
            amountByPage: p.amountByPage,
          })
      : undefined,
  );
}

// ==========================================
// QUOTATION GATEWAY ACTIONS
// ==========================================

function simulateQuotation(p: Record<string, unknown>) {
  const body = montaSimulacaoCotacao({
    cepOrigem: p.cepOrigem,
    cepDestino: p.cepDestino,
    peso: p.peso,
    volumes: p.volumes,
    valorMercadoria: p.valorMercadoria,
    cnpjRemetente: p.cnpjRemetente,
    originCityId: p.originCityId,
    destinationCityId: p.destinationCityId,
    packs: p.packs,
    ncm: p.ncm,
  });
  if (!body) {
    throw new RTEError(
      "Cotação exige o id da cidade de origem e destino: informe originCityId/destinationCityId ou rode a ação city-by-zipcode antes",
      "RTE_BAD_REQUEST",
      422,
      QUOTATION_GATEWAY,
    );
  }
  const faltando = camposObrigatoriosFaltando(body);
  if (faltando.length > 0) {
    throw new RTEError(
      `Cotação sem campo obrigatório da API v3: ${faltando.join(", ")}`,
      "RTE_BAD_REQUEST",
      422,
      QUOTATION_GATEWAY,
    );
  }
  return apiMutate(QUOTATION_GATEWAY, "POST", "/api/v1/simula-cotacao", body);
}

/**
 * Etapa 042: CityId já confirmado no cache `rte_city_ids` (etapa 022). Best-effort:
 * sem env, sem tabela ou com erro de rede devolve `undefined` e a resolução segue
 * pela busca por CEP, que é o comportamento anterior.
 */
async function lerCityIdDoCache(cep: string | null): Promise<number | undefined> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!cep || !supabaseUrl || !serviceKey) return undefined;
  try {
    const supabase = createClient(supabaseUrl, serviceKey);
    const { data, error } = await supabase
      .from("rte_city_ids")
      .select("city_id")
      .eq("cep", cep)
      .maybeSingle();
    if (error) {
      log.warn("[rodonaves-api] Cache rte_city_ids indisponível", {
        erro: error.message,
      });
      return undefined;
    }
    return normalizaCityId((data as { city_id?: unknown } | null)?.city_id);
  } catch (erro) {
    log.warn("[rodonaves-api] Cache rte_city_ids sem resposta", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return undefined;
  }
}

/**
 * Grava o CityId descoberto para a próxima cotação (item 022 "atualizar a cada
 * cotação bem-sucedida"). Best-effort: duplicidade, RLS ou erro de rede só geram
 * log — a cotação já tem o CityId em mãos.
 */
async function gravarCityIdNoCache(
  cep: string | null,
  item: unknown,
  cityId: number,
): Promise<void> {
  const local = cidadeDoItem(item);
  if (!cep || !local) return;
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return;
  try {
    const supabase = createClient(supabaseUrl, serviceKey);
    const { error } = await supabase.from("rte_city_ids").insert({
      cep,
      city_id: cityId,
      cidade: local.cidade,
      uf: local.uf,
      fonte: "descoberto",
      confirmado_em: new Date().toISOString(),
    });
    if (error) {
      // Cidade já cadastrada (carga inicial da 022) sem CEP: completa o CEP para
      // a próxima cotação sair do cache. Conflito de CEP ou de cidade com outro
      // CEP só gera log.
      const { error: erroUpdate } = await supabase
        .from("rte_city_ids")
        .update({ cep, confirmado_em: new Date().toISOString() })
        .ilike("cidade", local.cidade)
        .eq("uf", local.uf)
        .is("cep", null);
      if (erroUpdate) {
        log.warn("[rodonaves-api] CEP não gravado no cache de CityId", {
          cep,
          erro: error.message,
        });
      }
    }
  } catch (erro) {
    log.warn("[rodonaves-api] Cache de CityId indisponível para gravação", {
      cep,
      erro: erro instanceof Error ? erro.message : String(erro),
    });
  }
}

/** Id de cidade do TMS a partir do CEP (selfattendance `city/zipcode`). */
async function resolveCityIdByZip(
  zipCode: string,
  campo: "originCityId" | "destinationCityId",
): Promise<number> {
  const cep = normalizaCep(zipCode);
  // Etapa 042: o cache da etapa 022 evita uma chamada por cotação e é a fonte
  // confirmada do CityId (a tabela recusa 99999 por CHECK).
  const doCache = await lerCityIdDoCache(cep);
  if (doCache) return doCache;

  const data = await searchCityByZipCode(zipCode);
  const item = Array.isArray(data) ? data[0] : data;
  const cityId = normalizaCityId(item);
  if (!cityId) {
    throw new RTEError(
      `Não foi possível obter ${campo} para o CEP ${zipCode}: a busca de cidade não devolveu CityId`,
      "RTE_BAD_REQUEST",
      422,
      SELFATTENDANCE_GATEWAY,
    );
  }
  await gravarCityIdNoCache(cep, item, cityId);
  return cityId;
}

// NEW: Generate actual quotation (creates in TMS)
function generateQuotation(p: Record<string, unknown>) {
  return apiMutate(QUOTATION_GATEWAY, "POST", "/api/v1/gera-cotacao", p.body);
}

// NEW: Generate first quotation
function generateFirstQuotation(p: Record<string, unknown>) {
  return apiMutate(
    QUOTATION_GATEWAY,
    "POST",
    "/api/v1/gera-primeira-cotacao",
    p.body,
  );
}

// NEW: Update quotation contact after creation
function updateQuotationContact(p: Record<string, unknown>) {
  return apiMutate(
    QUOTATION_GATEWAY,
    "PUT",
    "/api/v1/atualiza-contato-cotacao",
    p.body,
  );
}

// NEW: Digital carrier quotation
function generateDigitalCarrierQuotation(p: Record<string, unknown>) {
  return apiMutate(
    QUOTATION_GATEWAY,
    "POST",
    "/api/v1/gera-cotacao-transp-digital",
    p.body,
  );
}

// NEW: Update NF-e key for quotation
function updateQuotationInvoiceKey(p: Record<string, unknown>) {
  return apiMutate(
    QUOTATION_GATEWAY,
    "PUT",
    "/api/v1/atualiza-nfe-cotacao",
    p.body,
  );
}

/**
 * Divisor de cubagem contratado da RTE, de `transportadoras.fator_cubagem`
 * (etapa 015). Best-effort: sem banco, sem linha ou com erro devolve `null` e
 * quem chama cai no padrao de mercado.
 */
async function fatorCubagemDaRodonaves(): Promise<number | null> {
  const supabase = clienteAdmin();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from("transportadoras")
      .select("fator_cubagem")
      .eq("codigo_integracao", "rodonaves")
      .is("deleted_at", null)
      .maybeSingle();
    if (error) return null;
    return fatorCubagemCadastrado(
      (data as { fator_cubagem?: unknown } | null)?.fator_cubagem,
    );
  } catch {
    return null;
  }
}

async function getCubageFactor(taxId: string, companyId?: string) {
  // O escopo de gestao da RTE responde 403 com o JWT da operacao (isMaster=N),
  // entao na pratica o fator sai sempre daqui. Ate agora era a constante 300
  // chumbada: a tela mostrava peso taxavel com divisor de mercado, nao com o
  // contratado, e o operador so descobria a diferenca na fatura.
  const cadastrado = await fatorCubagemDaRodonaves();
  const fator = fatorCubagemEfetivo(cadastrado);
  return withFallback(
    () =>
      apiGet(QUOTATION_GATEWAY, "/api/v1/peso-cubado", {
        taxIdRegistration: taxId,
        companyId: companyId as string,
      }),
    { fallback: "local", note: notaDoFatorCubagem(cadastrado) },
    () => ({
      // A UI de cotacao le CubingFactor/cubingFactor; os outros dois nomes
      // ficam por compatibilidade com consumidores antigos.
      CubingFactor: fator,
      CubageFactor: fator,
      TaxIdRegistration: taxId,
      CompanyId: companyId ?? null,
    }),
  );
}

/**
 * Prazo de entrega derivado da simulação de cotação.
 *
 * Não existe gateway de prazo na RTE: o SLA é um
 * campo da própria cotação (`DeliveryTime` em `Data[]`). O prazo depende da
 * rota (CEP → id de cidade), não do peso, então os parâmetros de cotação que a
 * tela de prazo não envia entram com valores neutros e `RegisterSimulation`
 * fica de fora — nada é registrado no TMS do parceiro.
 */
async function prazoPorCotacao(p: Record<string, unknown>) {
  const cepOrigem = String(p.cepOrigem ?? "");
  const cepDestino = String(p.cepDestino ?? "");
  const originCityId =
    normalizaCityId(p.originCityId) ??
    (await resolveCityIdByZip(cepOrigem, "originCityId"));
  const destinationCityId =
    normalizaCityId(p.destinationCityId) ??
    (await resolveCityIdByZip(cepDestino, "destinationCityId"));

  const resposta = await simulateQuotation({
    cepOrigem,
    cepDestino,
    peso: p.peso ?? 1,
    volumes: p.volumes ?? 1,
    valorMercadoria: p.valorMercadoria ?? 100,
    // `cnpjDefault` vive no handler; aqui (nível de módulo) o default vem do env.
    cnpjRemetente:
      p.cnpjRemetente || Deno.env.get("RODONAVES_CNPJ_REMETENTE") || "",
    originCityId,
    destinationCityId,
  });

  // `resumoCotacao` continua sendo a fonte do prazo base (contrato da etapa 045);
  // `prazosPorTipo` só acrescenta a separação PF/PJ quando a RTE devolve.
  const { prazoDias } = resumoCotacao(resposta);
  const prazos = prazosPorTipo(resposta);
  const tipo = tipoPorDocumento(p.documentoDestinatario);
  const prazo = prazoDoDestinatario(prazos, tipo);
  const prazoFinal = prazo.dias ?? prazoDias;
  if (prazoFinal === undefined) {
    throw new RTEError(
      "A cotação não devolveu prazo de entrega para esta rota",
      "RTE_UPSTREAM_ERROR",
      502,
      QUOTATION_GATEWAY,
    );
  }
  const validadeEm = validadeDaCotacao(resposta);
  return {
    success: true,
    data: {
      Prazo: prazoFinal,
      DataPrevistaEntrega: dataPrevistaEntrega(prazoFinal) ?? null,
      PrazoBase: prazos.base ?? null,
      PrazoPF: prazos.pf ?? null,
      PrazoPJ: prazos.pj ?? null,
      PrazoDestinatario: tipo ?? null,
      AcrescimoPrazoDias: prazo.acrescimoDias,
      ValidadeEm: validadeEm ?? null,
      DiasAteVencer: diasAte(validadeEm) ?? null,
      DistanciaKm: distanciaDaCotacao(resposta) ?? null,
    },
  };
}

// ==========================================
// CUSTOMER GATEWAY ACTIONS (ALL NEW)
// ==========================================

function saveCustomer(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiMutate(
        CUSTOMER_GATEWAY,
        "POST",
        "/api/v1/customer/savecustomer",
        p.body,
      ),
    {
      fallback: "local",
      note: "customer-save responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function getCustomerById(id: number) {
  return withFallback(
    () => apiGet(CUSTOMER_GATEWAY, `/api/v1/customer/${id}`, {}),
    {
      fallback: "local",
      note: "customer-get-by-id responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function getCustomersByDate(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(CUSTOMER_GATEWAY, "/api/v1/customer", {
        LastChangedDate: p.lastChangedDate as string,
        Page: p.page as number,
        AmountByPage: p.amountByPage as number,
      }),
    {
      fallback: "local",
      note: "customer-list responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function getCustomerByTaxId(p: Record<string, unknown>) {
  return apiGet(CUSTOMER_GATEWAY, "/api/v1/customer/getbytaxidregistration", {
    TaxIdRegistration: p.taxIdRegistration as string,
    Page: p.page as number,
    AmountByPage: p.amountByPage as number,
  });
}

function getCustomerByDescription(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(CUSTOMER_GATEWAY, "/api/v1/customer/getbydescription", {
        Key: p.key as string,
        Description: p.description as string,
        Page: p.page as number,
        AmountByPage: p.amountByPage as number,
      }),
    {
      fallback: "local",
      note: "customer-search responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function getCustomerFullByDescription(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(CUSTOMER_GATEWAY, "/api/v1/customer/getfullbydescription", {
        Key: p.key as string,
        Description: p.description as string,
        Page: p.page as number,
        AmountByPage: p.amountByPage as number,
      }),
    {
      fallback: "local",
      note: "customer-search-full responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function getAddressesByTaxId(taxId: string) {
  return withFallback(
    () =>
      apiGet(
        CUSTOMER_GATEWAY,
        `/api/v1/address/getbytaxidregistration/${taxId}`,
        {},
      ),
    {
      fallback: "local",
      note: "address-list responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function createAddress(p: Record<string, unknown>) {
  return withFallback(
    () => apiMutate(CUSTOMER_GATEWAY, "POST", "/api/v1/address", p.body),
    {
      fallback: "local",
      note: "address-create responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function updateAddress(p: Record<string, unknown>) {
  return withFallback(
    () => apiMutate(CUSTOMER_GATEWAY, "PUT", "/api/v1/address", p.body),
    {
      fallback: "local",
      note: "address-update responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function deleteAddress(id: number) {
  return withFallback(
    () => apiMutate(CUSTOMER_GATEWAY, "DELETE", `/api/v1/address/${id}`),
    {
      fallback: "local",
      note: "address-delete responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function updatePerson(p: Record<string, unknown>) {
  return withFallback(
    () => apiMutate(CUSTOMER_GATEWAY, "PUT", "/api/v1/person", p.body),
    {
      fallback: "local",
      note: "person-update responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

// ==========================================
// PICKUP GATEWAY ACTIONS (ALL NEW)
// ==========================================

function getPickupById(id: number) {
  return apiGet(PICKUP_GATEWAY, `/api/v1/pickup/${id}`, {});
}

function createPickup(p: Record<string, unknown>) {
  return apiMutate(PICKUP_GATEWAY, "POST", "/api/v1/pickup", p.body);
}

function createPickupByQuotation(p: Record<string, unknown>) {
  return apiMutate(
    PICKUP_GATEWAY,
    "POST",
    "/api/v1/pickup/pickupbyquotationprotocol",
    p.body,
  );
}

function getAvailablePickupDates(protocol: number) {
  return apiGet(PICKUP_GATEWAY, "/api/v1/pickup/getavaliablepickupdate", {
    protocol,
  });
}

// getavaliablepickupdatebyparms responde 403: com protocolo informado, as
// datas vêm da rota por protocolo, que é liberada.
function getAvailablePickupDatesByParams(p: Record<string, unknown>) {
  const protocol = Number(p.protocol ?? 0);
  return withFallback(
    () =>
      apiGet(PICKUP_GATEWAY, "/api/v1/pickup/getavaliablepickupdatebyparms", {
        OriginUnit: p.originUnit as number,
        PersonId: p.personId as number,
        Cep: p.cep as string,
        Address: p.address as string,
        Number: p.number as string,
        Supplement: p.supplement as string,
        District: p.district as string,
        City: p.city as string,
        UnitFederationCode: p.unitFederationCode as string,
      }),
    {
      fallback: protocol > 0 ? "pickup-available-dates" : "local",
      note:
        protocol > 0
          ? "getavaliablepickupdatebyparms responde 403: datas obtidas pelo protocolo da coleta."
          : "getavaliablepickupdatebyparms responde 403: informe o protocolo da coleta para ver as datas.",
    },
    protocol > 0 ? () => getAvailablePickupDates(protocol) : undefined,
  );
}

function getPickupByProtocol(protocol: number) {
  return apiGet(PICKUP_GATEWAY, "/api/v1/pickup/getpickupbyprotocol", {
    protocol,
  });
}

function reschedulePickup(protocol: number, pickupDate: string) {
  return apiMutate(
    PICKUP_GATEWAY,
    "PUT",
    "/api/v1/pickup/updatepickupdatebyprotocol",
    undefined,
    { protocol, pickupDate },
  );
}

function cancelPickup(protocol: number) {
  return apiMutate(
    PICKUP_GATEWAY,
    "POST",
    "/api/v1/pickup/cancelpickupbyprotocol",
    undefined,
    { protocol },
  );
}

function resendExpressPickup(id: number) {
  return withFallback(
    () =>
      apiMutate(
        PICKUP_GATEWAY,
        "POST",
        "/api/v1/pickup/resendrodonavesexpresspickup",
        undefined,
        { id },
      ),
    {
      fallback: "local",
      note: "pickup-resend-express responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function pickupRescheduleOrFinalize(p: Record<string, unknown>) {
  return apiMutate(
    PICKUP_GATEWAY,
    "POST",
    "/api/v1/pickup/pickupreschedulingorfinalizingoccurrence",
    undefined,
    {
      pickupId: p.pickupId as number,
      writeoffId: p.writeoffId as number,
      writeoffObservation: p.writeoffObservation as string,
      finalizingOccurrence: p.finalizingOccurrence as boolean,
    },
  );
}

function generateAutomaticPickup(p: Record<string, unknown>) {
  return apiMutate(
    PICKUP_GATEWAY,
    "POST",
    "/webapi/automaticpickup/generateautomaticpickup",
    p.body,
  );
}

// ==========================================
// SELFATTENDANCE GATEWAY ACTIONS (ALL NEW)
// ==========================================

// city/description responde 403: a busca é feita pelo CEP.
function searchCityByDescription(description: string, uf?: string) {
  return withFallback(
    () =>
      apiGet(SELFATTENDANCE_GATEWAY, "/webapi/city/description", {
        description,
        uf: uf as string,
      }),
    {
      fallback: "city-by-zipcode",
      note: "A busca de cidade por nome responde 403: use o CEP (city-by-zipcode).",
    },
  );
}

function searchCityByZipCode(zipCode: string) {
  return apiGet(SELFATTENDANCE_GATEWAY, "/webapi/city/zipcode", { zipCode });
}

// A rota real do CEP -> endereco e tentada primeiro; quando ela responde 403
// para o nosso escopo, a cadeia local (`resolveAddressByZip`) resolve com cache
// por CEP e marca a fonte (selfattendance → ViaCEP → BrasilAPI).
function getAddressByZipCode(zipCode: string) {
  return withFallback(
    () =>
      apiGet(SELFATTENDANCE_GATEWAY, "/webapi/city/zipcodeaddress", {
        zipCode,
      }),
    {
      fallback: "resolve-address",
      note: "city/zipcodeaddress pode responder 403: endereço resolvido pela cadeia local de CEP.",
    },
    () => resolveAddressByZip(zipCode),
  );
}

// tracking-steps-bot responde 403: as etapas vêm do gateway de rastreio.
function trackingStepsBot(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(SELFATTENDANCE_GATEWAY, "/webapi/tracking/v1/tracking-steps-bot", {
        TaxIdRegistration: p.taxIdRegistration as string,
        InvoiceNumber: p.invoiceNumber as string,
        InvoiceKey: p.invoiceKey as string,
        ProtocolNumber: p.protocolNumber as string,
      }),
    {
      fallback: "tracking-steps",
      note: "tracking-steps-bot responde 403: etapas obtidas pelo gateway de rastreio.",
    },
    () =>
      trackingSteps({
        taxIdRegistration: p.taxIdRegistration,
        invoiceNumber: p.invoiceNumber,
        invoiceKey: p.invoiceKey,
        protocolNumber: p.protocolNumber,
      }),
  );
}

// tracking-last-steps-bot responde 403: devolve a trilha completa e o
// último item é a etapa atual do frete.
function trackingLastStepsBot(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiGet(
        SELFATTENDANCE_GATEWAY,
        "/webapi/tracking/v1/tracking-last-steps-bot",
        {
          TaxIdRegistration: p.taxIdRegistration as string,
          InvoiceNumber: p.invoiceNumber as string,
          InvoiceKey: p.invoiceKey as string,
          ProtocolNumber: p.protocolNumber as string,
        },
      ),
    {
      fallback: "tracking-steps",
      note: "tracking-last-steps-bot responde 403: devolvida a trilha completa (último item = etapa atual).",
    },
    () =>
      trackingSteps({
        taxIdRegistration: p.taxIdRegistration,
        invoiceNumber: p.invoiceNumber,
        invoiceKey: p.invoiceKey,
        protocolNumber: p.protocolNumber,
      }),
  );
}

function getUnitData(unitId?: number) {
  return apiGet(SELFATTENDANCE_GATEWAY, "/webapi/unit/v1", {
    unitId: unitId as number,
  });
}

function getUnitCalendarByProtocol(protocol: number) {
  return withFallback(
    () =>
      apiGet(SELFATTENDANCE_GATEWAY, "/webapi/unit/v1/calenderunitbyprotocol", {
        protocol,
      }),
    {
      fallback: "local",
      note: "unit-calendar responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

function selfAttendanceQuotation(p: Record<string, unknown>) {
  return withFallback(
    () =>
      apiMutate(SELFATTENDANCE_GATEWAY, "POST", "/webapi/quotation", p.body),
    {
      fallback: "quotation",
      note: "nova-cotacao (SelfAttendance) responde 403: cotação feita pela rota liberada.",
    },
    () => simulateQuotation((p.body as Record<string, unknown>) ?? p),
  );
}

function selfAttendanceDeliveryTime(p: Record<string, unknown>) {
  return apiMutate(
    SELFATTENDANCE_GATEWAY,
    "POST",
    "/webapi/deliverytime",
    p.body,
  );
}

function validateCustomerForQuotation(p: Record<string, unknown>) {
  return apiGet(SELFATTENDANCE_GATEWAY, "/webapi/customer/byvalidquotation", {
    TaxId: p.taxId as string,
    Origin: p.origin as string,
  });
}

// ==========================================
// MAIN HANDLER
// ==========================================

/**
 * Etapa 061/166: telefone do cliente para avisar o reagendamento. O embed de
 * `clientes` pode voltar como objeto ou array, dependendo da relacao.
 */
function nomeDaTransportadora(entrega: unknown): string | null {
  const bruto = (entrega as { transportadoras?: unknown } | null)?.transportadoras;
  const transportadora = Array.isArray(bruto) ? bruto[0] : bruto;
  const nome = (transportadora as { nome_fantasia?: string | null } | undefined)
    ?.nome_fantasia;
  return nome ?? null;
}

/**
 * Etapa 19 (coordenacao) — o prazo do frete vira aviso.
 *
 * `situacaoDoPrazoCliente` decide entre normal, em risco e atrasado; aqui so
 * comparamos com a trilha para saber o que ja foi avisado e disparamos o que
 * falta. O cliente recebe apenas atraso (risco antes do prazo e alarme sem
 * acao); os colaboradores recebem os dois pelo canal interno — o WhatsApp da
 * empresa via Zapp Web V2, que e a regra do dono para mensagem a colaborador.
 *
 * A trilha em `notificacoes_envio` e gravada so depois do envio dar certo, para
 * que uma falha seja tentada de novo na proxima rodada do cron em vez de ficar
 * registrada como avisada.
 */
async function avisarPrazoDoEnvio(
  supabase: SupabaseAdmin,
  dados: {
    entrega: {
      id: string;
      numero_entrega?: string | null;
      previsao_entrega?: string | null;
      codigo_rastreamento?: string | null;
    };
    status: string | null;
    ultimoEventoEm: string | null;
    previsaoEntrega: string | null;
    transportadora: string | null;
    telefone: string | null;
    podeAvisarCliente: boolean;
  },
): Promise<SituacaoPrazoCliente | null> {
  const situacao = situacaoDoPrazoCliente(
    { statusNormalizado: dados.status, ultimoEventoEm: dados.ultimoEventoEm },
    dados.previsaoEntrega,
  );
  if (!situacao || situacao === "normal") return situacao;

  const { data: avisos } = await supabase
    .from("notificacoes_envio")
    .select("gatilho, destinatario")
    .eq("entrega_id", dados.entrega.id)
    .like("gatilho", "prazo-%");

  const linhas = (avisos ?? []) as Array<{
    gatilho?: string | null;
    destinatario?: string | null;
  }>;
  const anteriorDe = (destinatario: string): SituacaoPrazoCliente | null => {
    let grau = -1;
    let achado: SituacaoPrazoCliente | null = null;
    for (const linha of linhas) {
      if (linha.destinatario !== destinatario) continue;
      const estado = linha.gatilho === "prazo-atrasado"
        ? "atrasado" as const
        : linha.gatilho === "prazo-em-risco"
        ? "em_risco" as const
        : null;
      if (!estado) continue;
      if (grauDaSituacao(estado) > grau) {
        grau = grauDaSituacao(estado);
        achado = estado;
      }
    }
    return achado;
  };

  const base = {
    numeroEntrega: dados.entrega.numero_entrega ?? null,
    previsaoEntrega: dados.previsaoEntrega,
    transportadora: dados.transportadora,
    codigoRastreamento: dados.entrega.codigo_rastreamento ?? null,
  };
  const gatilho = gatilhoDoPrazo(situacao);

  const trilha = async (
    destinatario: "cliente" | "operacao",
    tipo: "cliente" | "interno",
  ) => {
    const { error } = await supabase.from("notificacoes_envio").insert({
      entrega_id: dados.entrega.id,
      canal: destinatario === "cliente" ? "whatsapp" : "interna",
      gatilho,
      destinatario,
      destinatario_tipo: tipo,
      status: "enviado",
      enviado_em: new Date().toISOString(),
      payload: { situacao, previsao_entrega: dados.previsaoEntrega ?? null },
    });
    // 23505 = a mesma situacao ja estava na trilha; nao e erro.
    if (error && error.code !== "23505") {
      log.warn("[rodonaves-api] Trilha do aviso de prazo nao gravada", {
        entrega: dados.entrega.id,
        erro: error.message,
      });
    }
  };

  const textoAoCliente = mensagemDePrazoAoCliente(situacao, base);
  if (
    textoAoCliente &&
    dados.podeAvisarCliente &&
    dados.telefone &&
    telefoneValido(dados.telefone) &&
    deveEscalarPrazo(situacao, anteriorDe("cliente"))
  ) {
    const aviso = await invokeFunction("whatsapp-notification", {
      action: "send_custom",
      template: "prazo_cliente",
      phone: dados.telefone,
      entrega_id: dados.entrega.id,
      variables: { message: textoAoCliente },
    });
    if (aviso.ok) {
      await trilha("cliente", "cliente");
    } else {
      log.warn("[rodonaves-api] Aviso de prazo ao cliente nao enviado", {
        entrega: dados.entrega.id,
        motivo: aviso.reason ?? aviso.error ?? "desconhecido",
      });
    }
  }

  if (deveEscalarPrazo(situacao, anteriorDe("operacao"))) {
    const avisoInterno = await invokeFunction("whatsapp-notification", {
      action: "send_internal_alert",
      template: "prazo_entrega",
      entrega_id: dados.entrega.id,
      variables: { message: mensagemDePrazoAoInterno(situacao, base) },
    });
    if (avisoInterno.ok) {
      await trilha("operacao", "interno");
    } else {
      log.warn("[rodonaves-api] Aviso de prazo interno nao enviado", {
        entrega: dados.entrega.id,
        motivo: avisoInterno.reason ?? avisoInterno.error ?? "desconhecido",
      });
    }
  }

  return situacao;
}

function telefoneDoCliente(entrega: unknown): string | null {
  const bruto = (entrega as { cliente?: unknown } | null)?.cliente;
  const cliente = Array.isArray(bruto) ? bruto[0] : bruto;
  const telefone = (cliente as { contato_telefone?: string | null } | undefined)
    ?.contato_telefone;
  return telefone ?? null;
}

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return corsResponse(req);
  }

  // Ficha 07-06: sem isto, a chave publica (anon) bastava para chamar. Cron
  // interno (rte-gateway-health-check) manda x-internal-secret; UI manda a
  // sessao do usuario logado.
  if (!requireInternalSecret(req)) {
    const auth = await requireUser(req);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  try {
    const rl = await checkRateLimit(req, "rodonaves-api", { maxRequests: 30 });
    if (!rl.allowed) {
      return new Response(
        JSON.stringify({ error: "Too many requests", retry_after: 900 }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const body = await req.json();
    const { action, ...params } = body;

    if (!action || typeof action !== "string") {
      return new Response(
        JSON.stringify({
          error: "Validation error",
          message: "action is required",
        }),
        {
          status: 422,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    let result: unknown;
    const cnpjDefault = Deno.env.get("RODONAVES_CNPJ_REMETENTE") || "";

    // Fallback para RODONAVES_CNPJ_REMETENTE quando o cliente nao envia cnpjRemetente.
    // Valida so quando nem o parametro nem o default existem (2.15).
    const resolveCnpj = (params: Record<string, unknown>): string => {
      const val = params.cnpjRemetente;
      const resolved =
        typeof val === "string" && val.trim() ? val.trim() : cnpjDefault;
      if (resolved.length < 11) {
        throw new ValidationError(
          "cnpjRemetente",
          "cnpjRemetente is required and must have at least 11 characters",
        );
      }
      return resolved;
    };

    /** CNPJs consultados na malha: explícitos ou o remetente padrão. */
    const cnpjsDaRequisicao = (params: Record<string, unknown>): string[] => {
      const bruto = params.cnpjs ?? params.cnpjRemetente ?? cnpjDefault;
      const lista = Array.isArray(bruto) ? bruto : [bruto];
      return lista
        .map((valor) => String(valor ?? "").replace(/\D/g, ""))
        .filter((valor) => valor.length >= 11);
    };

