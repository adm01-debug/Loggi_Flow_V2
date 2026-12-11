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
  body?: (input: unknown) => unknown;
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
}

export interface RestCarrierConfig {
  slug: CarrierSlug;
  label: string;
  /** Nome da variável de ambiente com a URL base (nunca a URL fixa no código). */
  baseUrlEnv: string;
  auth: RestAuthConfig;
  /** Ambiente injetado pelo chamador (`Deno.env.toObject()` na function real). */
  env: Record<string, string | undefined>;
  operations: Partial<Record<CarrierOperation, RestOperationConfig>>;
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
      const baseUrl = config.env[config.baseUrlEnv];
      if (!baseUrl) throw credencialAusente(config.baseUrlEnv);

      const authHeaders = montarAuthHeaders(config.auth, config.env);
      const url = new URL(opConfig.path(input), baseUrl);
      if (opConfig.query) {
        for (const [chave, valor] of Object.entries(opConfig.query(input))) {
          if (valor !== undefined) url.searchParams.set(chave, valor);
        }
      }

      const corpo = opConfig.body ? opConfig.body(input) : undefined;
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
        const erro = new Error(
          `${config.label} respondeu ${response.status}`,
        ) as Error & { code?: string; status?: number; detail?: unknown };
        erro.code =
          response.status === 429 ? "limite_excedido" : "transportadora_indisponivel";
        erro.status = response.status;
        erro.detail = json;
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
      return { data, raw: json };
    };
  }

  return defineCarrierAdapter({
    slug: config.slug,
    label: config.label,
    operations,
    handlers,
  });
}
