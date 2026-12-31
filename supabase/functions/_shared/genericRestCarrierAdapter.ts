/**
 * Adaptador genérico para transportadora com API REST simples — construído
 * para tornar a entrada de qualquer transportadora nova um trabalho de
 * configuração, não de um arquivo de edge function do zero por transportadora
 * (pedido de 2026-12-11, em cima do contrato da etapa 025 do
 * PLANO_TRANSPORTADORAS_200_ETAPAS).
 *
 * O que já é genérico e não precisa ser escrito de novo por este módulo:
 * retentativa (`carrierRetry.ts`), circuito (`circuitBreaker.ts`), idempotência
 * (`carrierIdempotency.ts`) e o catálogo de credenciais (`carrierCredentials.ts`)
 * já vivem em `carrierGateway.ts`, comuns a todas as transportadoras. Este
 * módulo cuida só do que muda de uma API para outra: montar a chamada HTTP
 * (rota, corpo, autenticação) e extrair o dado de negócio da resposta.
 *
 * Use quando a transportadora expõe REST + JSON com autenticação Basic,
 * Bearer ou header fixo (a maioria das APIs brasileiras de frete). Para fluxo
 * fora do padrão (SOAP, assinatura própria, paginação exótica), escreva um
 * adaptador dedicado como os de Rodonaves/Lalamove e registre-o do mesmo jeito
 * em `carrierRegistry.ts`.
 *
 * Receita para uma transportadora nova (ver exemplo no fim do arquivo e em
 * `carrierRegistry.ts`):
 *   1. Acrescentar o slug em `CarrierSlug` (`carrierAdapter.ts`) — o compilador
 *      força a completar `PERFIS_RETENTATIVA` (`carrierRetry.ts`).
 *   2. Acrescentar as chaves de segredo em `SEGREDOS_POR_TRANSPORTADORA`
 *      (`carrierCredentials.ts`), para a tela mostrar "configurado".
 *   3. Chamar `createRestCarrierAdapter({ ... })` com a configuração da API.
 *   4. Acrescentar o adaptador em `DEFAULT_CARRIER_ADAPTERS`
 *      (`carrierRegistry.ts`).
 * Nenhum `Deno.serve` novo, nenhuma function nova: o `carrier-gateway`
 * existente já expõe a transportadora assim que ela entra no registro.
 *
 * Sem `Deno.*` de propósito (só usa `fetch`/`URL`/`btoa`, padrão da Edge
 * Runtime e também disponível no Node do vitest), para o mesmo motivo de
 * `carrierAdapter.ts`: o teste importa este arquivo direto, sem mock de Deno.
 */
import {
  type CarrierAdapter,
  type CarrierContext,
  type CarrierOperation,
  type CarrierSlug,
  defineCarrierAdapter,
} from "./carrierAdapter.ts";

/** Como montar o cabeçalho de autenticação a partir do ambiente do servidor. */
export type RestAuthConfig =
  | { type: "none" }
  | { type: "basic"; userEnv: string; passEnv: string }
  | { type: "bearer"; tokenEnv: string }
  | { type: "header"; headerName: string; valueEnv: string };

export interface RestOperationConfig {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Caminho relativo à base (ex.: `/v1/cotacao`); recebe o payload do gateway. */
  path: (input: unknown) => string;
  /** Corpo da requisição; omitido quando o método não aceita corpo. */
  body?: (input: unknown, context: CarrierContext) => unknown;
  /** Parâmetros de query string; `undefined` não entra na URL. */
  query?: (input: unknown) => Record<string, string | undefined>;
  /** Extrai o dado de negócio da resposta já decodificada (200/201/...). */
  parseData?: (json: unknown, response: Response) => unknown;
  /**
   * Resposta HTTP 2xx que na verdade é erro de negócio (ex.: `{ sucesso:
   * false, motivo: "..." }`). Devolva o motivo para virar erro do contrato, ou
   * `null`/vazio quando a resposta é válida.
   */
  isBusinessError?: (json: unknown) => string | null | undefined;
  /**
   * Corpo devolvido quando o HTTP é de erro (4xx/5xx). Sem isso, o adaptador
   * responde um texto genérico e guarda o JSON cru em `detail` — o operador vê
   * "Braspress respondeu 400" e não o motivo que a transportadora escreveu.
   * Etapa 030 do PLANO_BRASPRESS.
   */
  parseError?: (
    json: unknown,
    response: Response,
  ) => { code?: string; message: string; carrierCode?: string } | null;
}

export interface RestCarrierConfig {
  slug: CarrierSlug;
  label: string;
  /**
   * Nome da variável de ambiente com a URL base (nunca a URL fixa no código).
   * Aceita função quando o ambiente decide a URL (ex.: homologação/produção).
   */
  baseUrlEnv: string | ((env: Record<string, string | undefined>) => string);
  /**
   * Autenticação a montar. Aceita função quando o ambiente decide qual par de
   * credenciais usar — assim a mensagem de `credencial_ausente` cita a secret
   * que realmente falta (`BRASPRESS_USER_HML` e não `BRASPRESS_USER`).
   */
  auth:
    | RestAuthConfig
    | ((env: Record<string, string | undefined>) => RestAuthConfig);
  /** Ambiente injetado pelo chamador (`Deno.env.toObject()` na function real). */
  env: Record<string, string | undefined>;
  operations: Partial<Record<CarrierOperation, RestOperationConfig>>;
  /**
   * Ambiente desta chamada (`hml`/`prd`), quando a API tem dois. O valor vai no
   * envelope como `environment`, para a tela provar com qual credencial falou.
   * Etapa 032 do PLANO_BRASPRESS.
   */
  environment?: (env: Record<string, string | undefined>) => string;
  /** Cabeçalhos fixos além de `Content-Type`/`Accept` e autenticação. */
  headers?: Record<string, string>;
  /** Tempo padrão por chamada quando o `CarrierContext` não define um. */
  defaultTimeoutMs?: number;
}

function credencialAusente(chave: string): Error & { code: string } {
  const erro = new Error(`credencial ausente: ${chave}`) as Error & {
    code: string;
  };
  erro.code = "credencial_ausente";
  return erro;
}

function montarAuthHeaders(
  auth: RestAuthConfig,
  env: Record<string, string | undefined>,
): Record<string, string> {
  switch (auth.type) {
    case "none":
      return {};
    case "bearer": {
      const token = env[auth.tokenEnv];
      if (!token) throw credencialAusente(auth.tokenEnv);
      return { Authorization: `Bearer ${token}` };
    }
    case "basic": {
      const usuario = env[auth.userEnv];
      const senha = env[auth.passEnv];
      if (!usuario || !senha) {
        throw credencialAusente(`${auth.userEnv}/${auth.passEnv}`);
      }
      return { Authorization: `Basic ${btoa(`${usuario}:${senha}`)}` };
    }
    case "header": {
      const valor = env[auth.valueEnv];
      if (!valor) throw credencialAusente(auth.valueEnv);
      return { [auth.headerName]: valor };
    }
  }
}

async function lerCorpo(response: Response): Promise<unknown> {
  const texto = await response.text();
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

/**
 * Espera pedida pela transportadora (`Retry-After`), em ms. A doc manda o valor
 * em segundos; a data HTTP também é aceita porque é o outro formato da RFC. Sem
 * header, `undefined` — o backoff calculado localmente continua valendo.
 */
function retryAfterMsDaResposta(response: Response): number | undefined {
  const bruto = response.headers.get("retry-after");
  if (!bruto) return undefined;
  const segundos = Number(bruto.trim());
  if (Number.isFinite(segundos)) {
    return segundos > 0 ? Math.round(segundos * 1000) : 0;
  }
  const data = Date.parse(bruto);
  if (Number.isNaN(data)) return undefined;
  const espera = data - Date.now();
  return espera > 0 ? espera : 0;
}

/**
 * Constrói um `CarrierAdapter` a partir de configuração declarativa. A
 * transportadora nova vira um objeto de configuração, não uma function nova.
 */
export function createRestCarrierAdapter(
  config: RestCarrierConfig,
): CarrierAdapter {
  const operations = Object.keys(config.operations) as CarrierOperation[];
  const handlers: Partial<
    Record<
      CarrierOperation,
      (
        input: unknown,
        context: CarrierContext,
      ) => Promise<{ data: unknown; raw: unknown }>
    >
  > = {};

  for (const operation of operations) {
    const opConfig = config.operations[operation];
    if (!opConfig) continue;

    handlers[operation] = async (input, context) => {
      // Um `Proxy` porque `config.env` tambem pode ser um (leitura na chamada).
      const daTela = context.credenciais ?? {};
      const env = new Proxy(config.env, {
        get: (alvo, chave: string) => daTela[chave] ?? alvo[chave],
      });
      const chaveUrl = typeof config.baseUrlEnv === "function"
        ? config.baseUrlEnv(config.env)
        : config.baseUrlEnv;
      const baseUrl = config.env[chaveUrl];
      if (!baseUrl) throw credencialAusente(chaveUrl);

      const authConfig = typeof config.auth === "function"
        ? config.auth(config.env)
        : config.auth;
      const authHeaders = montarAuthHeaders(authConfig, env);
      const url = new URL(opConfig.path(input), baseUrl);
      if (opConfig.query) {
        for (const [chave, valor] of Object.entries(opConfig.query(input))) {
          if (valor !== undefined) url.searchParams.set(chave, valor);
        }
      }

      const corpo = opConfig.body ? opConfig.body(input, context) : undefined;
      const timeoutMs =
        context.timeoutMs ?? config.defaultTimeoutMs ?? 10_000;
      const controller = new AbortController();
      const temporizador = setTimeout(() => controller.abort(), timeoutMs);

      let response: Response;
      try {
        response = await fetch(url.toString(), {
          method: opConfig.method,
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...config.headers,
            ...authHeaders,
          },
          body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
          signal: context.signal ?? controller.signal,
        });
      } catch (causa) {
        if (causa instanceof Error && causa.name === "AbortError") {
          const erro = new Error(
            `${config.label} não respondeu em ${timeoutMs}ms`,
          ) as Error & { code: string };
          erro.code = "tempo_esgotado";
          throw erro;
        }
        throw causa;
      } finally {
        clearTimeout(temporizador);
      }

      const json = await lerCorpo(response);

      if (!response.ok) {
        const traduzido = opConfig.parseError?.(json, response) ?? null;
        const esperaPedida = retryAfterMsDaResposta(response);
        const code =
          traduzido?.code ??
          (response.status === 429 ? "limite_excedido" : "transportadora_indisponivel");
        const mensagemBase = traduzido?.message ?? `${config.label} respondeu ${response.status}`;
        const erro = new Error(
          esperaPedida !== undefined && esperaPedida > 0 && code === "limite_excedido"
            ? `${mensagemBase} — a transportadora pede ${Math.round(esperaPedida / 1000)} s antes da próxima chamada`
            : mensagemBase,
        ) as Error & {
          code?: string;
          status?: number;
          detail?: unknown;
          carrierCode?: string;
          retryAfterMs?: number;
        };
        erro.code = code;
        erro.status = response.status;
        erro.detail = json;
        if (traduzido?.carrierCode) erro.carrierCode = traduzido.carrierCode;
        if (esperaPedida !== undefined) erro.retryAfterMs = esperaPedida;
        throw erro;
      }

      const motivoNegocio = opConfig.isBusinessError?.(json);
      if (motivoNegocio) {
        const erro = new Error(motivoNegocio) as Error & {
          code?: string;
          detail?: unknown;
        };
        erro.code = "transportadora_recusou";
        erro.detail = json;
        throw erro;
      }

      const data = opConfig.parseData ? opConfig.parseData(json, response) : json;
      const ambiente = config.environment?.(config.env);
      return {
        data,
        raw: json,
        ...(ambiente ? { environment: ambiente } : {}),
      };
    };
  }

  return defineCarrierAdapter({
    slug: config.slug,
    label: config.label,
    operations,
    handlers,
  });
}
