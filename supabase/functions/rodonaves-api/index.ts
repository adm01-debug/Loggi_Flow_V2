import { safeFetch } from "../_shared/safeFetch.ts";
import {
  credenciaisDaTela,
  credencialDoSlug,
} from "../_shared/carrierCredentialStore.ts";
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
    { auth: { autoRefreshToken: false, persistSession: false } },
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
import { parseAcao } from "./parse.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";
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
import {
  coletaCriadaUtil,
  dadosDaColetaCriada,
} from "../_shared/coletaCriada.ts";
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
import { camposDaEntregaConfirmada } from "../_shared/dataEntregaReal.ts";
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
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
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
  // E107: o que foi salvo na Configuracoes de Frete vence o `Deno.env`.
  const credenciais = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const username = (
    await credencialDoSlug(credenciais, "rodonaves", "RODONAVES_USERNAME")
  ).valor;
  const password = (
    await credencialDoSlug(credenciais, "rodonaves", "RODONAVES_PASSWORD")
  ).valor;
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato
async function getToken(gateway: string): Promise<string> {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato
async function hallsByDestinationAddress(p: {
  endereco: EnderecoMalha;
  cnpjs: readonly string[];
}) {
  return apiGet(
    UNITTOCITY_GATEWAY,
    "/api/v1/unittocity/getWithHallsByDestinationAddressAndCustomers",
    parametrosMalha(p.endereco, p.cnpjs),
  );
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function unitToCity(p: Record<string, unknown>) {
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
  return createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function idDoRodonaves(supabase: SupabaseAdmin): Promise<string | null> {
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
    const unidade = Array.isArray(relacao) ? (relacao[0] ?? null) : relacao;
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
async function gravarMalhaNoBanco(
  zip: string,
  cobertura: MalhaAtendida,
): Promise<void> {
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
      log.warn("[rodonaves-api] falha ao gravar malha_cep", {
        zip,
        erro: error.message,
      });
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
/**
 * Etapa E168: transportadora SEM cadastro nao deve ser chamada.
 *
 * O cron de rastreio (rte-sync-tracking-*, de meia em meia hora) chamava a RTE
 * mesmo sem `RODONAVES_USERNAME` / `RODONAVES_PASSWORD`, e o `pedeToken` devolvia
 * 503 `RTE_NOT_CONFIGURED` a cada rodada -- 48 erros por dia no painel, sem que
 * nada estivesse quebrado: a integracao simplesmente nao foi cadastrada.
 *
 * Aqui o sync pula ANTES de qualquer chamada, registra UMA linha `sem_cadastro`
 * em `rte_gateway_health` (o painel ja le essa tabela) e a rotina para limpa:
 * nunca sai 503 por falta de credencial, e o operador ve na tela que falta
 * cadastrar, em vez de um erro repetido que parece defeito.
 */
type SemCadastro = {
  gateway: "config";
  online: false;
  httpStatus: 0;
  latencyMs: 0;
  error: string;
};

export const MOTIVO_SEM_CADASTRO =
  "sem cadastro: faltam RODONAVES_USERNAME e/ou RODONAVES_PASSWORD nos secrets";

/** E107: vale a credencial salva na tela ou a do ambiente, como no `pedeToken`. */
export async function credencialDaRteConfigurada(): Promise<boolean> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const daTela = supabaseUrl && serviceKey
    ? await credenciaisDaTela(
      createClient(supabaseUrl, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      }),
      "rodonaves",
    )
    : {};
  return ["RODONAVES_USERNAME", "RODONAVES_PASSWORD"].every((chave) =>
    isSecretConfigured(daTela[chave] ?? Deno.env.get(chave))
  );
}

/**
 * Grava o motivo UMA vez: se a ultima linha do gateway `config` ja diz
 * `sem cadastro`, nao insere outra. Sem isso o cron de meia em meia hora
 * enchia a tabela de linhas identicas -- o mesmo sintoma, so que em disco.
 */
async function registraSemCadastro(): Promise<boolean> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return false;
  try {
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: ultima, error: erroLeitura } = await supabase
      .from("rte_gateway_health")
      .select("error_message")
      .eq("gateway", "config")
      .order("checked_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (erroLeitura) {
      log.error("[rodonaves-api] leitura do estado sem cadastro falhou", {
        error: erroLeitura.message,
      });
      return false;
    }
    if (ultima?.error_message === MOTIVO_SEM_CADASTRO) return false; // ja registrado

    const { error } = await supabase.from("rte_gateway_health").insert({
      gateway: "config",
      online: false,
      http_status: 0,
      latency_ms: 0,
      error_message: MOTIVO_SEM_CADASTRO,
      checked_at: new Date().toISOString(),
    });
    if (error) {
      log.error("[rodonaves-api] registro sem cadastro falhou", {
        error: error.message,
      });
      return false;
    }
    return true;
  } catch (error) {
    log.error("[rodonaves-api] registro sem cadastro exception", {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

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

    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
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
      log.error("[rodonaves-api] persistHealth failed:", {
        error: error.message,
      });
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function trackShipment(p: Record<string, unknown>) {
  return apiGet(TRACKING_GATEWAY, "/api/v1/tracking", {
    TaxIdRegistration: p.taxIdRegistration as string,
    InvoiceNumber: p.invoiceNumber as string,
    InvoiceKey: p.invoiceKey as string,
    ProtocolNumber: p.protocolNumber as string,
    CTeNumber: p.cTeNumber as number,
    IsCustomerPortal: p.isCustomerPortal as boolean,
  });
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function trackBatch(p: Record<string, unknown>) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function trackBatchPagination(p: Record<string, unknown>) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function trackBatchByParams(p: Record<string, unknown>) {
  return apiGet(TRACKING_GATEWAY, "/api/v1/tracking/batchpaginationbyparms", {
    TaxIdRegistration: p.taxIdRegistration as string,
    CTeNumber: p.cTeNumber as number,
    InvoiceNumber: p.invoiceNumber as string,
    ProtocolNumber: p.protocolNumber as string,
    Page: p.page as number,
  });
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function trackingSteps(p: Record<string, unknown>) {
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
          await varrerJanelaDeRastreio(
            base,
            metade,
            chavesVistas,
            profundidade + 1,
          ),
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
    operationType:
      typeof p.operationType === "number" ? p.operationType : undefined,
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
    log.warn(
      "[rodonaves-api] Rodonaves sem cadastro: fretes avulsos ignorados",
    );
    return { semPedido: 0, comSugestao: 0 };
  }
  const transportadoraId = transportadora.id as string;

  const naoVazios = (valores: Array<string | null | undefined>) => [
    ...new Set(
      valores.filter(
        (valor): valor is string => !!valor && valor.trim() !== "",
      ),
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

  const avulsos = fretes.filter((frete) =>
    freteNaoVinculado(frete, conhecidos),
  );
  const agora = new Date().toISOString();
  const linhas = linhasDeFretesAvulsos(
    transportadoraId,
    avulsos,
    candidatas,
  ).map((linha) => ({ ...linha, ultima_deteccao: agora }));
  if (linhas.length > 0) {
    const { error } = await supabase
      .from("fretes_sem_pedido")
      .upsert(linhas, { onConflict: "transportadora_id,chave" });
    if (error) throw error;
  }
  const comSugestao = linhas.filter(
    (linha) => linha.sugestao_entrega_id,
  ).length;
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
  const mes =
    mesValido(typeof params.mes === "string" ? params.mes : null) ??
    MES_INICIAL_HISTORICO;
  const janela = janelaDoMes(mes);
  if (!janela)
    throw new Error(`Mês inválido para a carga histórica: ${params.mes}`);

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
    continuaEm: restantes > 0 ? (ultima?.fim ?? null) : null,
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function trackBatchByOccurrenceDate(p: Record<string, unknown>) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getDeliveryProof(p: Record<string, unknown>) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getDeliveryProofHQ(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getDeliveryInfo(p: Record<string, unknown>) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getDeliveryReceiptBatch(p: Record<string, unknown>) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getDeliveryReceiptByProtocols(p: Record<string, unknown>) {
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
  const desde = new Date(
    Date.now() - JANELA_DE_BUSCA_DIAS * 86_400_000,
  ).toISOString();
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
      error_message: resultado.situacao === "divergente" ? descricao : null,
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
  const cnpj =
    opcoes.cnpjRemetente || Deno.env.get("RODONAVES_CNPJ_REMETENTE") || "";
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
    alvos = fila.tentar.slice(0, limite).map((item) => ({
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
        supabase.storage
          .from("documents")
          .upload(caminho, bytes, { contentType, upsert: true }),
      urlAssinada: async (caminho) => {
        const { data } = await supabase.storage
          .from("documents")
          .createSignedUrl(caminho, 60 * 60 * 24 * 365);
        return data?.signedUrl ?? null;
      },
      registrarAuditoria: async (linha) =>
        await supabase.from("delivery_receipt_audit").insert(linha),
      atualizarEntrega: async (url) =>
        await supabase
          .from("entregas")
          .update({ comprovante_entrega_url: url })
          .eq("id", entrega.id),
    });
    resultados.push({ entregaId: entrega.id, ...resultado });
  }

  const salvos = resultados.filter((r) => r.estado === "salvo").length;
  const bloqueados = resultados.filter((r) => r.estado === "bloqueado").length;
  return { resultados, salvos, bloqueados, tentados: resultados.length };
}

// NEW: OCCURRENCE RECEIPTS (3 endpoints)
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getOccurrenceReceipt(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getOccurrenceReceiptList(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getOccurrenceReceiptImageUrl(p: Record<string, unknown>) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getOrders(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function simulateQuotation(p: Record<string, unknown>) {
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
async function lerCityIdDoCache(
  cep: string | null,
): Promise<number | undefined> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!cep || !supabaseUrl || !serviceKey) return undefined;
  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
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
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function generateQuotation(p: Record<string, unknown>) {
  return apiMutate(QUOTATION_GATEWAY, "POST", "/api/v1/gera-cotacao", p.body);
}

// NEW: Generate first quotation
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function generateFirstQuotation(p: Record<string, unknown>) {
  return apiMutate(
    QUOTATION_GATEWAY,
    "POST",
    "/api/v1/gera-primeira-cotacao",
    p.body,
  );
}

// NEW: Update quotation contact after creation
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function updateQuotationContact(p: Record<string, unknown>) {
  return apiMutate(
    QUOTATION_GATEWAY,
    "PUT",
    "/api/v1/atualiza-contato-cotacao",
    p.body,
  );
}

// NEW: Digital carrier quotation
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function generateDigitalCarrierQuotation(p: Record<string, unknown>) {
  return apiMutate(
    QUOTATION_GATEWAY,
    "POST",
    "/api/v1/gera-cotacao-transp-digital",
    p.body,
  );
}

// NEW: Update NF-e key for quotation
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function updateQuotationInvoiceKey(p: Record<string, unknown>) {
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
    // deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato
    async () => ({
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function saveCustomer(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getCustomerById(id: number) {
  return withFallback(
    () => apiGet(CUSTOMER_GATEWAY, `/api/v1/customer/${id}`, {}),
    {
      fallback: "local",
      note: "customer-get-by-id responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getCustomersByDate(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getCustomerByTaxId(p: Record<string, unknown>) {
  return apiGet(CUSTOMER_GATEWAY, "/api/v1/customer/getbytaxidregistration", {
    TaxIdRegistration: p.taxIdRegistration as string,
    Page: p.page as number,
    AmountByPage: p.amountByPage as number,
  });
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getCustomerByDescription(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getCustomerFullByDescription(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getAddressesByTaxId(taxId: string) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function createAddress(p: Record<string, unknown>) {
  return withFallback(
    () => apiMutate(CUSTOMER_GATEWAY, "POST", "/api/v1/address", p.body),
    {
      fallback: "local",
      note: "address-create responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function updateAddress(p: Record<string, unknown>) {
  return withFallback(
    () => apiMutate(CUSTOMER_GATEWAY, "PUT", "/api/v1/address", p.body),
    {
      fallback: "local",
      note: "address-update responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function deleteAddress(id: number) {
  return withFallback(
    () => apiMutate(CUSTOMER_GATEWAY, "DELETE", `/api/v1/address/${id}`),
    {
      fallback: "local",
      note: "address-delete responde 403 (gestão interna da RTE): sem alternativa liberada neste contrato.",
    },
  );
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function updatePerson(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getPickupById(id: number) {
  return apiGet(PICKUP_GATEWAY, `/api/v1/pickup/${id}`, {});
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function createPickup(p: Record<string, unknown>) {
  return apiMutate(PICKUP_GATEWAY, "POST", "/api/v1/pickup", p.body);
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function createPickupByQuotation(p: Record<string, unknown>) {
  return apiMutate(
    PICKUP_GATEWAY,
    "POST",
    "/api/v1/pickup/pickupbyquotationprotocol",
    p.body,
  );
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getAvailablePickupDates(protocol: number) {
  return apiGet(PICKUP_GATEWAY, "/api/v1/pickup/getavaliablepickupdate", {
    protocol,
  });
}

// getavaliablepickupdatebyparms responde 403: com protocolo informado, as
// datas vêm da rota por protocolo, que é liberada.
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getAvailablePickupDatesByParams(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getPickupByProtocol(protocol: number) {
  return apiGet(PICKUP_GATEWAY, "/api/v1/pickup/getpickupbyprotocol", {
    protocol,
  });
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function reschedulePickup(protocol: number, pickupDate: string) {
  return apiMutate(
    PICKUP_GATEWAY,
    "PUT",
    "/api/v1/pickup/updatepickupdatebyprotocol",
    undefined,
    { protocol, pickupDate },
  );
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function cancelPickup(protocol: number) {
  return apiMutate(
    PICKUP_GATEWAY,
    "POST",
    "/api/v1/pickup/cancelpickupbyprotocol",
    undefined,
    { protocol },
  );
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function resendExpressPickup(id: number) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function pickupRescheduleOrFinalize(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function generateAutomaticPickup(p: Record<string, unknown>) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function searchCityByDescription(description: string, uf?: string) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function searchCityByZipCode(zipCode: string) {
  return apiGet(SELFATTENDANCE_GATEWAY, "/webapi/city/zipcode", { zipCode });
}

// A rota real do CEP -> endereco e tentada primeiro; quando ela responde 403
// para o nosso escopo, a cadeia local (`resolveAddressByZip`) resolve com cache
// por CEP e marca a fonte (selfattendance → ViaCEP → BrasilAPI).
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getAddressByZipCode(zipCode: string) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function trackingStepsBot(p: Record<string, unknown>) {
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
// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function trackingLastStepsBot(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getUnitData(unitId?: number) {
  return apiGet(SELFATTENDANCE_GATEWAY, "/webapi/unit/v1", {
    unitId: unitId as number,
  });
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function getUnitCalendarByProtocol(protocol: number) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function selfAttendanceQuotation(p: Record<string, unknown>) {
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

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function selfAttendanceDeliveryTime(p: Record<string, unknown>) {
  return apiMutate(
    SELFATTENDANCE_GATEWAY,
    "POST",
    "/webapi/deliverytime",
    p.body,
  );
}

// deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato e pelo handler
async function validateCustomerForQuotation(p: Record<string, unknown>) {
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
  const bruto = (entrega as { transportadoras?: unknown } | null)
    ?.transportadoras;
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
      const estado =
        linha.gatilho === "prazo-atrasado"
          ? ("atrasado" as const)
          : linha.gatilho === "prazo-em-risco"
            ? ("em_risco" as const)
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

    const bruto = await req.json();

    // Auth e rate limit acima: quem nao prova identidade recebe 401, nao um 422
    // que confirmaria o formato esperado. A guarda antiga de `action` (422
    // proprio desta funcao, sem `code`, `fields`, `version` nem `requestId`)
    // ficou inalcancavel e saiu: o schema recusa o mesmo conjunto — `action`
    // ausente, nao-texto, `null` ou vazio — no envelope unico de
    // `_shared/contracts`. Os parametros de cada acao seguem em `parseAcao`
    // (`parse.ts`), que e por acao e nao cabe no schema do corpo.
    let corpo: Record<string, unknown>;
    try {
      corpo = validarCom(contratoDeEntrada, bruto) as Record<string, unknown>;
    } catch (err) {
      const falha =
        err instanceof ContractFailure
          ? err
          : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }
    const { action, ...params } = corpo as { action: string } & Record<
      string,
      unknown
    >;

    // Etapa 054: formato e tamanho dos parametros antes de qualquer chamada
    // ao gateway. ValidationError sai como 422 com o campo, nunca como 502.
    parseAcao(action, params);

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

    // E168: a rotina agendada de rastreio (`sync-tracking` pelos crons) nao
    // pode chamar a RTE sem credencial -- isso morria em 503
    // RTE_NOT_CONFIGURED a cada meia hora. Sem cadastro, o ciclo pula, o
    // motivo fica registrado uma vez em `rte_gateway_health` e a tela o
    // mostra. Fica ANTES do `switch` de proposito: os contratos de
    // tests/contracts recortam o `case "sync-tracking"` ate o primeiro
    // `break;` para analisar o sync, e um `break;` aqui dentro cortaria o
    // recorte no meio.
    if (action === "sync-tracking" && !(await credencialDaRteConfigurada())) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            synced: 0,
            consultadas: 0,
            pulado: true,
            motivo: MOTIVO_SEM_CADASTRO,
            registrou: await registraSemCadastro(),
            modo: params.modo === "ocorrencia" ? "ocorrencia" : "completo",
          },
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    switch (action) {
      // ===== TRACKING =====
      case "track": {
        const identificadores = identificadoresDeRastreio(params);
        if (identificadores.length === 0) {
          throw new RTEError(
            "Rastreio sem identificador: nem chave da NF-e, nem protocolo, nem CT-e, nem numero da NF",
            "RTE_BAD_REQUEST",
            422,
            TRACKING_GATEWAY,
            {
              publica:
                "Pedido sem identificador de rastreio · informe a chave da NF-e, o protocolo da cotação, o CT-e ou o número da NF",
              campos: [],
            },
          );
        }
        const cadeia = await rastrearComCadeia(
          identificadores,
          (grupo) =>
            trackShipment(
              parametrosDeRastreio(grupo, {
                taxIdRegistration:
                  (params.cnpjRemetente as string) || cnpjDefault,
                // Etapa 059: extravio total só aparece fora do portal do
                // cliente. Ignorar o pedido do chamador é de propósito.
                isCustomerPortal: false,
              }),
            ),
          (payload) => eventosCrus(payload).length > 0,
        );
        result = cadeia.resultado;
        // Etapa 053: o front guarda qual identificador funcionou e repete a
        // consulta com ele, sem repetir a cadeia inteira.
        if (
          cadeia.usado !== null &&
          result != null &&
          typeof result === "object"
        ) {
          (result as Record<string, unknown>).IdentificadorRastreio = {
            tipo: cadeia.usado.tipo,
            rotulo: cadeia.usado.rotulo,
            final: mascararIdentificador(cadeia.usado),
            tentativas: cadeia.tentativas,
          };
        }

        // O spec v3 devolve `events[]` (minúsculo, camelCase); chamadas antigas
        // viam `Events[]`. O RTETrackingPanel e a página Envios leem o shape
        // legado `Tracking[]`, então normaliza para os dois nomes.
        const dicionarioCodigos = await carregarDicionarioRodonaves();
        const eventos = eventosOrdenados(result, dicionarioCodigos);
        if (
          result != null &&
          typeof result === "object" &&
          eventos.length > 0
        ) {
          (result as Record<string, unknown>).Events = eventos.map((ev) => ({
            EventCode: ev.evento.rawCode,
            ProcedaCode: ev.evento.rawCode,
            Description: ev.descricao ?? ev.evento.label,
            EventDate: ev.data?.slice(0, 10) ?? "",
            EventTime: ev.data?.slice(11, 16) ?? "",
          }));
          (result as Record<string, unknown>).Tracking = eventos.map((ev) => ({
            DataOcorrencia: ev.data?.slice(0, 10) ?? "",
            HoraOcorrencia: ev.data?.slice(11, 16) ?? "",
            DescricaoOcorrencia: ev.descricao ?? ev.evento.label,
            CodigoOcorrencia: ev.evento.rawCode,
          }));
        }
        break;
      }

      case "track-batch": {
        const taxId = resolveCnpj(params);
        const startDate = requireString(params, "startDate");
        const endDate = requireString(params, "endDate");
        result = await trackBatch({
          taxIdRegistration: taxId || cnpjDefault,
          startDate,
          endDate,
          page: params.page,
          amountByPage: params.amountByPage || 50,
        });
        break;
      }

      case "track-batch-paginated": {
        const taxId = resolveCnpj(params);
        const startDate = requireString(params, "startDate");
        const endDate = requireString(params, "endDate");
        result = await trackBatchPagination({
          taxIdRegistration: taxId || cnpjDefault,
          startDate,
          endDate,
          page: params.page,
          amountByPage: params.amountByPage || 50,
          operationType: params.operationType,
          cTeNumber: params.cTeNumber,
        });
        break;
      }

      case "track-batch-by-params": {
        const taxId = resolveCnpj(params);
        result = await trackBatchByParams({
          taxIdRegistration: taxId || cnpjDefault,
          cTeNumber: params.cTeNumber,
          invoiceNumber: params.nfNumero,
          protocolNumber: params.protocolNumber,
          page: params.page,
        });
        break;
      }

      case "scan-tracking": {
        const taxId = resolveCnpj(params) || cnpjDefault;
        const varredura = await varreduraDoRastreio({
          taxIdRegistration: taxId,
          startDate: params.startDate,
          endDate: params.endDate,
          amountByPage: params.amountByPage,
          operationType: params.operationType,
        });
        // Etapa 054: frete que viajou sem pedido não pode desaparecer. Se a
        // pendência falhar, a varredura ainda é útil: reporta e segue.
        let semPedido = { semPedido: 0, comSugestao: 0 };
        try {
          const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
          const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
          const supabase = createClient(supabaseUrl, supabaseKey, { auth: { autoRefreshToken: false, persistSession: false } });
          semPedido = await registrarFretesAvulsos(supabase, varredura.fretes);
        } catch (erro) {
          log.warn("[rodonaves-api] Falha ao registrar fretes sem pedido", {
            erro: erro instanceof Error ? erro.message : String(erro),
          });
        }
        result = { ...varredura, ...semPedido };
        break;
      }

      case "tracking-steps": {
        result = await trackingSteps({
          taxIdRegistration: params.cnpjRemetente || cnpjDefault,
          invoiceNumber: params.nfNumero,
          invoiceKey: params.invoiceKey,
          protocolNumber: params.protocolNumber,
        });
        break;
      }

      case "track-batch-by-occurrence": {
        const taxId = resolveCnpj(params);
        const startDate = requireString(params, "startDate");
        const endDate = requireString(params, "endDate");
        result = await trackBatchByOccurrenceDate({
          taxIdRegistration: taxId || cnpjDefault,
          startDate,
          endDate,
          page: params.page,
          amountByPage: params.amountByPage || 50,
          operationType: params.operationType,
          cTeNumber: params.cTeNumber,
        });
        break;
      }

      // ===== DELIVERY RECEIPTS =====
      case "delivery-proof": {
        result = await getDeliveryProof({
          taxIdRegistration: params.cnpjRemetente || cnpjDefault,
          invoiceNumber: params.nfNumero,
          invoiceKey: params.invoiceKey,
          protocolNumber: params.protocolNumber,
        });
        break;
      }

      case "delivery-proof-hq": {
        result = await getDeliveryProofHQ({
          taxIdRegistration: params.cnpjRemetente || cnpjDefault,
          invoiceNumber: params.nfNumero,
          invoiceKey: params.invoiceKey,
          protocolNumber: params.protocolNumber,
        });
        break;
      }

      case "delivery-info": {
        result = await getDeliveryInfo({
          taxIdRegistration: params.cnpjRemetente || cnpjDefault,
          invoiceNumber: params.nfNumero,
          protocolNumber: params.protocolNumber,
        });
        break;
      }

      case "delivery-receipt-batch": {
        result = await getDeliveryReceiptBatch({
          body: params.body,
          protocols: params.protocols,
        });
        break;
      }

      case "delivery-receipt-by-protocols": {
        result = await getDeliveryReceiptByProtocols({
          protocols: params.protocols,
        });
        break;
      }

      // Etapa 066: comprovante bloqueado na entrega — o que ainda pode ser
      // tentado e o que ja virou pendencia.
      case "comprovantes-pendentes": {
        const supabase = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
          { auth: { autoRefreshToken: false, persistSession: false } },
        );
        result = await listarComprovantesPendentes(supabase);
        break;
      }

      case "retry-comprovantes": {
        const supabase = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
          { auth: { autoRefreshToken: false, persistSession: false } },
        );
        result = await repetirComprovantes(supabase, {
          cnpjRemetente: params.cnpjRemetente as string | undefined,
          limite: typeof params.limite === "number" ? params.limite : undefined,
          entregaIds: Array.isArray(params.entregaIds)
            ? (params.entregaIds as string[])
            : undefined,
        });
        break;
      }

      // Etapa 067: valida o recebedor do comprovante contra o evento.
      case "validar-comprovante": {
        const entregaId = requireString(params, "entregaId");
        const supabase = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
          { auth: { autoRefreshToken: false, persistSession: false } },
        );
        result = await validarComprovanteDaEntrega(supabase, entregaId);
        break;
      }

      // ===== OCCURRENCE RECEIPTS =====
      case "occurrence-receipt": {
        const billId = requireNumber(params, "billOfLadingId", { min: 1 });
        const code = requireString(params, "occurrenceCode");
        result = await getOccurrenceReceipt({
          billOfLadingId: billId,
          occurrenceCode: code,
          loadImageContent: params.loadImageContent,
        });
        break;
      }

      case "occurrence-receipt-list": {
        const billId = requireNumber(params, "billOfLadingId", { min: 1 });
        const code = requireString(params, "occurrenceCode");
        result = await getOccurrenceReceiptList({
          billOfLadingId: billId,
          occurrenceCode: code,
          loadImageContent: params.loadImageContent,
        });
        break;
      }

      case "occurrence-receipt-image": {
        const billId = requireNumber(params, "billOfLadingId", { min: 1 });
        const code = requireString(params, "occurrenceCode");
        result = await getOccurrenceReceiptImageUrl({
          billOfLadingId: billId,
          occurrenceCode: code,
          removeImageUrlExpire: params.removeImageUrlExpire,
        });
        break;
      }

      // ===== ORDERS =====
      case "orders": {
        const taxId = resolveCnpj(params);
        const startDate = requireString(params, "startDate");
        const endDate = requireString(params, "endDate");
        result = await getOrders({
          taxIdRegistration: taxId || cnpjDefault,
          customerType: params.customerType ?? 1,
          startDate,
          endDate,
          page: params.page,
          amountByPage: params.amountByPage || 20,
          invoiceNumber: params.invoiceNumber,
          cTeNumber: params.cTeNumber,
        });
        break;
      }

      // ===== QUOTATION =====
      case "quotation": {
        const cepOrigem = requireString(params, "cepOrigem", {
          pattern: /^\d{5}-?\d{3}$/,
        });
        const cepDestino = requireString(params, "cepDestino", {
          pattern: /^\d{5}-?\d{3}$/,
        });
        const peso = requireNumber(params, "peso", { min: 0.01, max: 100000 });
        const volumes = requireNumber(params, "volumes", {
          min: 1,
          max: 10000,
        });
        const valorMercadoria = requireNumber(params, "valorMercadoria", {
          min: 0,
        });

        // A API v3 exige o id da cidade de origem e destino: usa o informado ou
        // resolve pelo CEP na busca de cidade da selfattendance.
        const originCityId =
          normalizaCityId(params.originCityId) ??
          (await resolveCityIdByZip(cepOrigem, "originCityId"));
        const destinationCityId =
          normalizaCityId(params.destinationCityId) ??
          (await resolveCityIdByZip(cepDestino, "destinationCityId"));

        // Documento do destinatário decide o prazo (etapa 045): CPF cota como PF
        // e CNPJ como PJ. Precisa entrar na chave do cache, senão a cotação de
        // um tipo seria devolvida para o outro.
        const documentoDestinatario = String(
          params.documentoDestinatario ??
            params.cpfCnpjDestinatario ??
            params.destinatarioDocumento ??
            "",
        ).replace(/\D/g, "");

        // Try cache first
        const redis = getRedisClient();
        const cacheKey = chaveDeSimulacao({
          cepOrigem,
          cepDestino,
          originCityId,
          destinationCityId,
          peso,
          volumes,
          valorMercadoria,
          documentoDestinatario,
          packs: params.packs,
          ncm: params.ncm,
        });
        if (redis) {
          const cached = await redis.get(cacheKey);
          if (cached) {
            log.info(`[Cache] Cache hit for ${cacheKey}`);
            // Envelope padrão do gateway: a tela lê data.Valor/data.PrazoEntrega.
            const corpo = {
              success: true,
              data: cached,
              cache: "HIT",
            };
            return corsResponse(corpo, { "X-Cache": "HIT" });
          }
        }

        // Etapa 048: CEP fora da malha nunca vira cotacao Rodonaves - a RTE
        // recusaria depois e o operador perderia tempo. Consulta a cobertura
        // (com cache de 7 dias) e devolve o motivo para ele escolher outra
        // transportadora. `pularCobertura` existe para lote e testes.
        if (params.pularCobertura !== true) {
          const cobertura = await coberturaDoDestino(cepDestino, cnpjDefault);
          if (coberturaBloqueiaCotacao(cobertura)) {
            return corsResponse({
              success: false,
              code: "RTE_FORA_DE_COBERTURA",
              error: mensagemForaDeCobertura(cepDestino),
              cobertura,
            });
          }
        }

        result = await simulateQuotation({
          cepOrigem,
          cepDestino,
          peso,
          volumes,
          valorMercadoria,
          cnpjRemetente: params.cnpjRemetente || cnpjDefault,
          originCityId,
          destinationCityId,
          packs: params.packs,
          ncm: params.ncm,
        });

        // Envelope legado: a tela de cotação lê data.Valor/data.PrazoEntrega.
        const legado = envelopeLegado(result, documentoDestinatario);
        if (legado) {
          result = { ...(result as Record<string, unknown>), ...legado };
        }

        // Store in cache: nunca além da validade da própria cotação.
        if (redis) {
          const validadeEm = validadeDaCotacao(result);
          const dias = diasAte(validadeEm);
          const ttl =
            dias === undefined
              ? 600
              : Math.max(60, Math.min(600, dias * 86_400));
          await redis.set(cacheKey, result, { ex: ttl });
        }

        // Return with cache miss header if we have result
        if (result) {
          // Mesmo envelope do resto do gateway: sem success/data a tela descarta
          // a cotação como erro.
          const corpo = {
            success: true,
            data: result,
            cache: "MISS",
          };
          return corsResponse(corpo, { "X-Cache": "MISS" });
        }
        break;
      }

      case "generate-quotation": {
        validarFechamentoDaCotacao(params.body);
        result = await registrarProtocoloDaCotacao(
          params,
          await generateQuotation({ body: params.body }),
        );
        break;
      }

      case "generate-first-quotation": {
        validarFechamentoDaCotacao(params.body);
        result = await registrarProtocoloDaCotacao(
          params,
          await generateFirstQuotation({ body: params.body }),
        );
        break;
      }

      case "update-quotation-contact": {
        result = await updateQuotationContact({ body: params.body });
        break;
      }

      case "digital-carrier-quotation": {
        validarFechamentoDaCotacao(params.body);
        result = await registrarProtocoloDaCotacao(
          params,
          await generateDigitalCarrierQuotation({ body: params.body }),
        );
        break;
      }

      case "update-quotation-invoice-key": {
        result = await updateQuotationInvoiceKey({ body: params.body });
        break;
      }

      case "cubage-factor": {
        const taxId = resolveCnpj(params);
        // Cast, nao validacao: antes do schema `params` vinha de `req.json()`
        // como `any` e o valor seguia como estava. Tipar o campo aqui passaria a
        // recusar o que hoje e aceito.
        result = await getCubageFactor(
          taxId || cnpjDefault,
          params.companyId as string | undefined,
        );
        break;
      }

      case "deadline": {
        const cepOrigem = requireString(params, "cepOrigem", {
          pattern: /^\d{5}-?\d{3}$/,
        });
        const cepDestino = requireString(params, "cepDestino", {
          pattern: /^\d{5}-?\d{3}$/,
        });
        result = await prazoPorCotacao({ ...params, cepOrigem, cepDestino });
        break;
      }

      // ===== CUSTOMER =====
      case "customer-save": {
        result = await saveCustomer({ body: params.body });
        break;
      }

      case "customer-get-by-id": {
        const id = requireNumber(params, "id", { min: 1 });
        result = await getCustomerById(id);
        break;
      }

      case "customer-list": {
        const lastDate = requireString(params, "lastChangedDate");
        result = await getCustomersByDate({
          lastChangedDate: lastDate,
          page: params.page,
          amountByPage: params.amountByPage || 20,
        });
        break;
      }

      case "customer-get-by-taxid": {
        const taxId = requireString(params, "taxIdRegistration", {
          minLength: 11,
        });
        result = await getCustomerByTaxId({
          taxIdRegistration: taxId,
          page: params.page,
          amountByPage: params.amountByPage || 20,
        });
        break;
      }

      case "customer-search": {
        result = await getCustomerByDescription({
          key: params.key,
          description: params.description,
          page: params.page,
          amountByPage: params.amountByPage || 20,
        });
        break;
      }

      case "customer-search-full": {
        result = await getCustomerFullByDescription({
          key: params.key,
          description: params.description,
          page: params.page,
          amountByPage: params.amountByPage || 20,
        });
        break;
      }

      case "address-list": {
        const taxId = requireString(params, "taxIdRegistration", {
          minLength: 11,
        });
        result = await getAddressesByTaxId(taxId);
        break;
      }

      case "address-create": {
        result = await createAddress({ body: params.body });
        break;
      }

      case "address-update": {
        result = await updateAddress({ body: params.body });
        break;
      }

      case "address-delete": {
        const id = requireNumber(params, "id", { min: 1 });
        result = await deleteAddress(id);
        break;
      }

      case "person-update": {
        result = await updatePerson({ body: params.body });
        break;
      }

      // ===== PICKUP =====
      case "pickup-get": {
        const id = requireNumber(params, "id", { min: 1 });
        result = await getPickupById(id);
        break;
      }

      case "pickup-create": {
        result = await createPickup({ body: params.body });
        // Etapa 076: coleta criada a mao tambem guarda id/protocolo da RTE.
        if (typeof params.coletaId === "string" && params.coletaId.length > 0) {
          await registrarColetaCriada(clienteAdmin(), params.coletaId, result);
        }
        break;
      }

      case "pickup-create-by-quotation": {
        result = await createPickupByQuotation({ body: params.body });
        // Etapa 076: id da coleta na RTE + protocolo da cotacao em `coletas`.
        if (typeof params.coletaId === "string" && params.coletaId.length > 0) {
          await registrarColetaCriada(clienteAdmin(), params.coletaId, result);
        }
        break;
      }

      case "pickup-available-dates": {
        const protocol = requireNumber(params, "protocol", { min: 1 });
        result = await getAvailablePickupDates(protocol);
        break;
      }

      case "pickup-available-dates-by-params": {
        result = await getAvailablePickupDatesByParams(params);
        break;
      }

      case "pickup-get-by-protocol": {
        const protocol = requireNumber(params, "protocol", { min: 1 });
        result = await getPickupByProtocol(protocol);
        // Etapa 079: quando a consulta parte de uma coleta nossa, guarda o que a
        // RTE devolveu (motorista, placa, setor, limite) sem perder o payload.
        if (typeof params.coletaId === "string" && params.coletaId.length > 0) {
          await registrarConsultaDaColeta(
            clienteAdmin(),
            params.coletaId,
            result,
          );
        }
        break;
      }

      case "pickup-reschedule": {
        const protocol = requireNumber(params, "protocol", { min: 1 });
        const pickupDate = requireString(params, "pickupDate");
        result = await reschedulePickup(protocol, pickupDate);
        break;
      }

      case "pickup-cancel": {
        const protocol = requireNumber(params, "protocol", { min: 1 });
        result = await cancelPickup(protocol);
        break;
      }

      case "pickup-resend-express": {
        const id = requireNumber(params, "id", { min: 1 });
        result = await resendExpressPickup(id);
        break;
      }

      case "pickup-reschedule-or-finalize": {
        result = await pickupRescheduleOrFinalize(params);
        break;
      }

      case "pickup-automatic": {
        result = await generateAutomaticPickup({ body: params.body });
        break;
      }

      // ===== SELFATTENDANCE =====
      case "city-search": {
        const description = requireString(params, "description");
        result = await searchCityByDescription(
          description,
          params.uf as string | undefined,
        );
        break;
      }

      case "city-by-zipcode": {
        const zipCode = requireString(params, "zipCode");
        result = await searchCityByZipCode(zipCode);
        break;
      }

      case "address-by-zipcode": {
        const zipCode = requireString(params, "zipCode");
        result = await getAddressByZipCode(zipCode);
        break;
      }

      case "tracking-steps-bot": {
        result = await trackingStepsBot({
          taxIdRegistration: params.cnpjRemetente || cnpjDefault,
          invoiceNumber: params.nfNumero,
          invoiceKey: params.invoiceKey,
          protocolNumber: params.protocolNumber,
        });
        break;
      }

      case "tracking-last-steps-bot": {
        result = await trackingLastStepsBot({
          taxIdRegistration: params.cnpjRemetente || cnpjDefault,
          invoiceNumber: params.nfNumero,
          invoiceKey: params.invoiceKey,
          protocolNumber: params.protocolNumber,
        });
        break;
      }

      case "unit-data": {
        result = await getUnitData(params.unitId as number | undefined);
        break;
      }

      case "unit-calendar": {
        const protocol = requireNumber(params, "protocol", { min: 1 });
        result = await getUnitCalendarByProtocol(protocol);
        break;
      }

      case "self-attendance-quotation": {
        result = await selfAttendanceQuotation({ body: params.body });
        break;
      }

      case "self-attendance-delivery-time": {
        result = await selfAttendanceDeliveryTime({ body: params.body });
        break;
      }

      case "validate-customer-quotation": {
        result = await validateCustomerForQuotation({
          taxId: params.taxId,
          origin: params.origin,
        });
        break;
      }

      // ===== SYNC =====
      case "sync-tracking": {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, supabaseKey, { auth: { autoRefreshToken: false, persistSession: false } });

        // Etapa 020: a transportadora e resolvida pelo codigo estavel, nao por
        // nome. Antes `.or(nome_fantasia.ilike.%rodonaves%)`: renomear o
        // cadastro fazia o cron parar de sincronizar em silencio.
        // Etapa 055: `modo: "ocorrencia"` é o cron diário. Ele varre a data de
        // ocorrência das últimas horas e só reprocessa os envios que apareceram
        // — um reagendamento em frete do mês passado entra no mesmo dia sem
        // varrer a base inteira.
        const modoOcorrencia = params.modo === "ocorrencia";

        const consultaEntregas = supabase
          .from("entregas")
          .select(
            "id, nf_remessa, codigo_rastreamento, numero_entrega, status, observacoes, previsao_entrega, transportadora_id, cliente:clientes(contato_telefone), transportadoras!inner(nome_fantasia, codigo_integracao)",
          )
          .eq("transportadoras.codigo_integracao", "rodonaves")
          .not("nf_remessa", "is", null);

        // Etapa 058: frete encerrado não volta a ser consultado. Entregue,
        // devolvido ou cancelado já têm desfecho: cada consulta a mais gasta
        // cota da RTE sem chance de mudar nada na operação. No modo ocorrência a
        // varredura é quem filtra, então o encerrado que voltou a ter evento é
        // reaberto (item 2 da 058).
        const { data: entregas, error: fetchError } = modoOcorrencia
          ? await consultaEntregas
          : await consultaEntregas.not(
              "status",
              "in",
              '("entregue","finalizado","devolvido","cancelado")',
            );

        if (fetchError) throw fetchError;

        let entregasDoSync = entregas || [];
        if (modoOcorrencia) {
          const diasJanela =
            typeof params.diasJanela === "number" && params.diasJanela > 0
              ? Math.min(Math.round(params.diasJanela), 7)
              : 2;
          const agora = new Date();
          const inicioDaJanela = new Date(
            agora.getTime() - diasJanela * 86_400_000,
          );
          const isoDaData = (data: Date) => data.toISOString().slice(0, 10);
          const varredura = await varreduraDoRastreio({
            taxIdRegistration: params.cnpjRemetente || cnpjDefault,
            startDate: isoDaData(inicioDaJanela),
            endDate: isoDaData(agora),
            amountByPage: params.amountByPage,
          });
          const afetados = identificadoresAfetados(varredura.fretes);
          entregasDoSync = entregasDoSync.filter((entrega) =>
            entregaAfetada(
              {
                nfRemessa: entrega.nf_remessa,
                codigoRastreamento: entrega.codigo_rastreamento,
              },
              afetados,
            ),
          );
          log.info("[rodonaves-api] Sync por ocorrência", {
            fretesNaJanela: varredura.fretes,
            enviosAfetados: entregasDoSync.length,
          });
        }

        const dicionarioCodigos = await carregarDicionarioRodonaves();
        const cnpjRemetente = params.cnpjRemetente || cnpjDefault;
        const updates: Array<{
          id: string;
          status: string;
          lastEvent: string;
        }> = [];
        let reagendadosAvisados = 0;
        const reagendados: Array<{
          id: string;
          previsao_entrega: string;
          motivo: string | null;
        }> = [];

        // Etapa 19 (coordenacao): a flag e global (nao por cliente) e vale para
        // todo aviso ao cliente final, inclusive o de prazo. A segunda flag e a
        // trava do destinatario: a porta unica do Zapp nao endereca cliente
        // enquanto o contrato de mensagem a cliente nao existir (mural
        // 2026-12-15). Flag ausente = desligada, entao o aviso nasce fechado.
        const { data: flagsAviso } = await supabase
          .from("feature_flags")
          .select("key, is_enabled")
          .in("key", ["whatsapp_notifications_enabled", FLAG_AVISO_CLIENTE]);
        const flags = (flagsAviso ?? []) as FeatureFlagRow[];
        const podeAvisarCliente =
          isFlagEnabled(flags, "whatsapp_notifications_enabled") &&
          isFlagEnabled(flags, FLAG_AVISO_CLIENTE);

        for (const entrega of entregasDoSync) {
          try {
            const trackingData = await trackShipment({
              taxIdRegistration: cnpjRemetente,
              invoiceNumber: entrega.nf_remessa || "",
              // Etapa 059: sem `isCustomerPortal`, a RTE esconde extravio
              // total do histórico. O sync precisa ver tudo.
              isCustomerPortal: false,
            });

            const ultimo = ultimoEvento(trackingData, dicionarioCodigos);

            // Etapa 016/027: código que ninguém classificou entra como pendência
            // (`conhecido = false`) em vez de sumir no rastreio.
            const pendentes = codigosDesconhecidos(
              trackingData,
              dicionarioCodigos,
            );
            if (pendentes.length > 0) {
              try {
                await supabase.from("codigos_rastreio").upsert(
                  pendentes.map((pendente) => ({
                    transportadora: "rodonaves",
                    sistema: pendente.sistema,
                    codigo: pendente.codigo,
                    conhecido: false,
                    observacoes:
                      "Visto no sync de rastreio em " +
                      new Date().toISOString(),
                  })),
                  {
                    onConflict: "transportadora,sistema,codigo",
                    ignoreDuplicates: true,
                  },
                );
              } catch (erroPendente) {
                log.warn(
                  "[rodonaves-api] Falha ao registrar código desconhecido",
                  {
                    erro:
                      erroPendente instanceof Error
                        ? erroPendente.message
                        : String(erroPendente),
                  },
                );
              }
            }
            const newStatus = statusDoEvento(ultimo);
            const descricaoEvento =
              ultimo?.descricao ?? ultimo?.evento.label ?? null;

            // Etapa 051: persiste a trilha (etapa 015) e o envio (etapa 014).
            // Antes só `entregas.status` mudava: o histórico de fases não
            // existia e não havia como comparar o mesmo frete entre canais.
            try {
              const envioId = await garantirEnvioDaEntrega(supabase, entrega);
              if (envioId) {
                const linhas = linhasDeEventos(
                  envioId,
                  trackingData,
                  dicionarioCodigos,
                );
                if (linhas.length > 0) {
                  await supabase.from("eventos_rastreio").upsert(linhas, {
                    onConflict: "envio_id,ocorrido_em,codigo_original",
                    ignoreDuplicates: true,
                  });
                }
                // Etapa 057: o detalhe da malha (StepCode + TypeUnity) só é
                // buscado quando o envio mudou ou está em exceção — pedir
                // sempre consumiria a cota da RTE sem mostrar nada novo.
                if (
                  precisaDosPassos({
                    emExcecao:
                      newStatus === "ocorrencia" ||
                      isCritico(ultimo?.evento.exception),
                    houveMudanca:
                      newStatus !== null && newStatus !== entrega.status,
                  })
                ) {
                  try {
                    const detalhe = await trackingSteps({
                      taxIdRegistration: cnpjRemetente,
                      invoiceNumber: entrega.nf_remessa || "",
                      isCustomerPortal: false,
                    });
                    const linhasPassos = passosParaLinhas(envioId, detalhe);
                    if (linhasPassos.length > 0) {
                      await supabase
                        .from("eventos_rastreio")
                        .upsert(linhasPassos, {
                          onConflict: "envio_id,ocorrido_em,codigo_original",
                          ignoreDuplicates: true,
                        });
                    }
                  } catch (passoErro) {
                    log.warn(
                      "[rodonaves-api] Falha ao gravar as etapas detalhadas",
                      {
                        entrega: entrega.id,
                        erro:
                          passoErro instanceof Error
                            ? passoErro.message
                            : String(passoErro),
                      },
                    );
                  }
                }
                if (linhas.length > 0 || newStatus) {
                  await supabase
                    .from("envios_transportadora")
                    .update({
                      ...(newStatus ? { status_normalizado: newStatus } : {}),
                      ...(linhas.length > 0
                        ? {
                            ultimo_evento_em: linhas[0].ocorrido_em,
                            ultimo_evento_descricao: linhas[0].descricao,
                          }
                        : {}),
                    })
                    .eq("id", envioId);
                }
              }
            } catch (trilhaErro) {
              log.warn("[rodonaves-api] Falha ao gravar a trilha de rastreio", {
                entrega: entrega.id,
                erro:
                  trilhaErro instanceof Error
                    ? trilhaErro.message
                    : String(trilhaErro),
              });
            }
            if (ultimo && newStatus && newStatus !== "ocorrencia") {
              if (newStatus !== entrega.status) {
                await supabase
                  .from("entregas")
                  .update({
                    status: newStatus,
                    ...(newStatus === "entregue"
                      ? camposDaEntregaConfirmada(
                          ultimo.evento.date ?? ultimo.data,
                          entrega.observacoes,
                        )
                      : {}),
                  })
                  .eq("id", entrega.id);
                updates.push({
                  id: entrega.id,
                  status: newStatus,
                  lastEvent: descricaoEvento ?? "Evento RTE",
                });
              }
            }
            if (ultimo && newStatus === "ocorrencia") {
              const recusas = recusasDeNf(trackingData);
              const recusa = recusas[0] ?? null;
              // Etapa 062: quando a RTE manda `RefusedInvoice`, a ocorrência é
              // da recusa daquela NF (e não uma exceção genérica) — é ela que
              // dispara a devolução e o aviso ao vendedor.
              const tipo = recusa
                ? `RTE-RECUSA-NF-${recusa.nf}`
                : `RTE-${ultimo.evento.rawCode}`;
              // O cron roda a cada poucos minutos: sem esta checagem a mesma
              // exceção do rastreio virava uma ocorrência nova a cada rodada.
              const { data: existente } = await supabase
                .from("ocorrencias")
                .select("id")
                .eq("entrega_id", entrega.id)
                .eq("tipo_ocorrencia", tipo)
                .limit(1)
                .maybeSingle();
              if (!existente) {
                await supabase.from("ocorrencias").insert({
                  entrega_id: entrega.id,
                  tipo_ocorrencia: tipo,
                  descricao: recusa
                    ? `NF ${recusa.nf} recusada · ${
                        recusa.motivo ??
                        descricaoEvento ??
                        "sem motivo informado"
                      }`
                    : (descricaoEvento ?? ultimo.evento.label),
                  // Etapa 059: extravio/avaria/devolução chegam marcados como
                  // urgente — a triagem de ocorrências ordena por isso, então
                  // o extravio não espera na fila como uma tentativa comum.
                  ...(isCritico(ultimo.evento.exception) || recusa
                    ? { acao_tomada: ACAO_OCORRENCIA_CRITICA }
                    : {}),
                });
                // Etapa 173 item 1: recusa ou devolução abre a solicitação
                // de logística reversa. A tabela e a tela já existiam — o que
                // faltava era a origem escrever nela, então a mercadoria
                // voltando só entrava no sistema se alguém abrisse à mão.
                const sinaisReversa = {
                  exception: ultimo.evento.exception,
                  codigo: ultimo.evento.rawCode,
                  recusaNf: recusa?.nf ?? null,
                  motivo: recusa?.motivo ?? null,
                  descricao: descricaoEvento,
                };
                if (precisaLogisticaReversa(sinaisReversa)) {
                  try {
                    // Uma solicitação aberta por entrega basta: o cron roda a
                    // cada poucos minutos e reinserir duplicaria a fila.
                    const { data: reversaAberta } = await supabase
                      .from("logistica_reversa")
                      .select("id")
                      .eq("entrega_id", entrega.id)
                      .in("status", ["pendente", "aprovado", "em_transito"])
                      .limit(1)
                      .maybeSingle();
                    if (!reversaAberta) {
                      const { error: reversaErro } = await supabase
                        .from("logistica_reversa")
                        .insert({
                          entrega_id: entrega.id,
                          motivo: motivoDaReversa(sinaisReversa),
                          prioridade: prioridadeDaReversa(sinaisReversa),
                          status: "pendente",
                          descricao_detalhada: descricaoDaReversa(
                            sinaisReversa,
                            {
                              numeroEntrega: entrega.numero_entrega,
                              nf: entrega.nf_remessa,
                            },
                          ),
                        });
                      if (reversaErro) throw reversaErro;
                    }
                  } catch (reversaErro) {
                    log.warn(
                      "[rodonaves-api] Falha ao abrir logística reversa",
                      {
                        entrega: entrega.id,
                        erro:
                          reversaErro instanceof Error
                            ? reversaErro.message
                            : String(reversaErro),
                      },
                    );
                  }
                }
                // Etapa 059/062: o alerta entra como aviso interno (canal
                // `interna`) — para a operação em extravio/avaria/devolução,
                // para o vendedor quando a NF é recusada e para o financeiro,
                // que precisa do estorno (etapa 173 item 2).
                const alertar =
                  isCritico(ultimo.evento.exception) || recusa !== null;
                if (alertar) {
                  try {
                    const avisoBase = {
                      entrega_id: entrega.id,
                      canal: "interna" as const,
                      gatilho: tipo,
                      destinatario_tipo: "interno",
                      status: "pendente",
                      payload: {
                        nf: recusa?.nf ?? entrega.nf_remessa,
                        codigo: ultimo.evento.rawCode,
                        fase: ultimo.evento.phase,
                        descricao: descricaoEvento,
                        ...(recusa
                          ? {
                              motivo: recusa.motivo,
                              devolucaoPendente: true,
                            }
                          : {}),
                      },
                    };
                    const { error: alertaErro } = await supabase
                      .from("notificacoes_envio")
                      .insert([
                        {
                          ...avisoBase,
                          destinatario: recusa ? "vendedor" : "operacao",
                        },
                        ...(recusa
                          ? [{ ...avisoBase, destinatario: "financeiro" }]
                          : []),
                      ]);
                    // 23505 = o mesmo marco já foi avisado; não é erro.
                    if (alertaErro && alertaErro.code !== "23505") {
                      throw alertaErro;
                    }
                  } catch (alertaErro) {
                    log.warn(
                      "[rodonaves-api] Falha ao registrar alerta crítico",
                      {
                        entrega: entrega.id,
                        erro:
                          alertaErro instanceof Error
                            ? alertaErro.message
                            : String(alertaErro),
                      },
                    );
                  }
                }
              }
            }

            // Etapa 061: reagendamento da RTE atualiza a previsão do pedido.
            // Antes a nova data chegava no evento e era descartada; alguém
            // precisava digitar a previsão à mão no pedido.
            const reagendamento = reagendamentosDosEventos(trackingData)[0];
            if (reagendamento?.novaData) {
              const previsaoAtual = entrega.previsao_entrega
                ? new Date(entrega.previsao_entrega).toISOString()
                : null;
              if (reagendamento.novaData !== previsaoAtual) {
                const { error: reagendamentoErro } = await supabase
                  .from("entregas")
                  .update({ previsao_entrega: reagendamento.novaData })
                  .eq("id", entrega.id);
                if (reagendamentoErro) throw reagendamentoErro;
                reagendados.push({
                  id: entrega.id,
                  previsao_entrega: reagendamento.novaData,
                  motivo: reagendamento.motivo,
                });

                // Etapa 061 (item 3) / 166 (itens 1 e 2): a data nova so evita
                // viagem perdida se o cliente souber. A flag, o teto de avisos
                // por envio e a validacao da data ficam na edge; aqui so
                // decidimos se existe telefone para chamar.
                const telefoneDoAviso = telefoneDoCliente(entrega);
                if (podeAvisarCliente && telefoneValido(telefoneDoAviso)) {
                  const aviso = await invokeFunction("whatsapp-notification", {
                    action: "send_reschedule_notice",
                    phone: telefoneDoAviso,
                    entrega_id: entrega.id,
                    variables: {
                      numero: String(entrega.numero_entrega ?? ""),
                      previsao_nova: reagendamento.novaData,
                      previsao_anterior: previsaoAtual ?? "",
                      motivo: reagendamento.motivo ?? "",
                    },
                  });
                  if (aviso.ok) {
                    reagendadosAvisados += 1;
                  } else {
                    log.warn(
                      "[rodonaves-api] Aviso de reagendamento nao enviado",
                      {
                        entrega: entrega.id,
                        motivo: aviso.reason ?? aviso.error ?? "desconhecido",
                      },
                    );
                  }
                }
              }
            }

            // Etapa 19 (coordenacao): depois de gravar a trilha e a previsao,
            // o prazo do envio e reavaliado. A previsao nova do reagendamento
            // acima vale para esta conta; a antiga marcaria atraso falso.
            try {
              await avisarPrazoDoEnvio(supabase, {
                entrega,
                status: newStatus ?? entrega.status ?? null,
                ultimoEventoEm: ultimo?.data ?? null,
                previsaoEntrega:
                  reagendamento?.novaData ?? entrega.previsao_entrega ?? null,
                transportadora: nomeDaTransportadora(entrega),
                telefone: telefoneDoCliente(entrega),
                podeAvisarCliente,
              });
            } catch (prazoErro) {
              log.warn("[rodonaves-api] Falha ao avaliar o prazo do envio", {
                entrega: entrega.id,
                erro:
                  prazoErro instanceof Error
                    ? prazoErro.message
                    : String(prazoErro),
              });
            }
          } catch (trackErr) {
            log.error(`[rodonaves-api] Error tracking entrega ${entrega.id}:`, {
              error: String(trackErr),
            });
          }
        }
        const coletasDoCron = await consultarColetasDoDia(supabase);
        result = {
          synced: updates.length,
          consultadas: entregasDoSync.length,
          coletasConsultadas: coletasDoCron.consultadas,
          coletasComErro: coletasDoCron.erros,
          modo: modoOcorrencia ? "ocorrencia" : "completo",
          updates,
          reagendados,
          reagendadosAvisados,
        };
        break;
      }

      // ===== CARGA HISTÓRICA (etapa 056) =====
      case "backfill-tracking": {
        const supabase = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
          { auth: { autoRefreshToken: false, persistSession: false } },
        );
        result = await backfillDoHistorico(supabase, params, cnpjDefault);
        break;
      }

      // ===== R5: ENDEREÇO COM FALLBACK (DNE offline) =====
      case "resolve-address": {
        result = await resolveAddressByZip(
          String(params.cep ?? params.zipCode ?? ""),
        );
        break;
      }

      // ===== R6: MALHA DE ATENDIMENTO =====
      case "unit-to-city": {
        result = await unitToCity({
          zipCode: params.cep ?? params.zipCode,
          cityId: params.cityId,
        });
        break;
      }
      case "check-coverage": {
        // Etapa 091/092: usa banco e cache antes de pagar a consulta na API.
        result = await coberturaDoDestino(
          String(params.cep ?? params.zipCode ?? ""),
          cnpjsDaRequisicao(params)[0] ?? "",
        );
        break;
      }

      // ===== R7: HEALTH DOS 8 GATEWAYS =====
      case "health-all": {
        result = await healthAll(params.persist !== false);
        break;
      }

      default:
        return new Response(
          JSON.stringify({ error: `Unknown action: ${action}` }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
    }

    return new Response(JSON.stringify({ success: true, data: result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return validationErrorResponse(error, corsHeaders);
    }
    if (error instanceof RTEError) {
      log.error(`[rodonaves-api] ${error.code} @ ${error.gateway}:`, {
        message: error.message,
      });
      const status =
        error.code === "RTE_SCOPE_BLOCKED"
          ? 403
          : error.code === "RTE_TIMEOUT"
            ? 504
            : error.code === "RTE_BAD_REQUEST"
              ? 422
              : error.code === "RTE_NOT_CONFIGURED"
                ? 503
                : 502;
      return new Response(
        JSON.stringify({
          success: false,
          code: error.code,
          gateway: error.gateway,
          error: error.detalhe?.publica ?? MENSAGEM_POR_CODIGO[error.code],
          campos: error.detalhe?.campos.length
            ? error.detalhe.campos
            : undefined,
        }),
        {
          status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    return internalErrorResponse(error, corsHeaders, "rodonaves-api");
  }
};

if (import.meta.main) Deno.serve(handler);
