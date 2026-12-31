/**
 * Contrato único de transportadora — etapa 025 do plano de transportadoras.
 *
 * O front e os crons passam a falar com `carrier-gateway`; nenhum deles chama a
 * API de uma transportadora direto. Este módulo é o molde que todo adaptador
 * devolve, para que cotação, coleta, rastreio, comprovante e fatura tenham o
 * mesmo desenho independente de quem atende.
 *
 * `defineCarrierAdapter` existe para que a declaração de operações não minta: se
 * o adaptador diz que faz `book` e não implementa, o erro aparece na primeira
 * importação do módulo (na CI), não quando um operador clica no botão.
 *
 * Sem `Deno.*` de propósito: o teste do vitest importa este arquivo direto.
 */
import type { ConfigTransportadoraCotacao } from "./carrierConfigTransportadora.ts";

/** Operações que qualquer transportadora pode oferecer. */
export const CARRIER_OPERATIONS = [
  "quote",
  "book",
  "pickup",
  "track",
  "proof",
  "cancel",
  "coverage",
  "invoices",
] as const;

export type CarrierOperation = (typeof CARRIER_OPERATIONS)[number];

/** Transportadoras já atendidas por alguma edge function ou pela frota própria. */
export type CarrierSlug =
  | "rodonaves"
  | "lalamove"
  | "melhor-envio"
  | "braspress"
  | "total-express"
  | "frota";

export interface CarrierError {
  /** Código estável do sistema (`tempo_esgotado`, `credencial_ausente`, ...). */
  code: string;
  message: string;
  /** `true` só quando repetir a chamada pode dar outro resultado. */
  retryable: boolean;
  httpStatus?: number;
  /** Código cru da transportadora, para quem for ler o log dela. */
  carrierCode?: string;
  /**
   * Espera pedida pela transportadora no header `Retry-After`, em milissegundos.
   * Quando presente, é ela que manda no intervalo antes da nova tentativa
   * (`carrierRetry.ts`), em vez do backoff exponencial calculado aqui.
   */
  retryAfterMs?: number;
  detail?: unknown;
}

/**
 * Resposta normalizada. `carrier`, `raw` e `fetched_at` são obrigatórios por
 * contrato: sem `raw` não dá para auditar o que a transportadora respondeu, e
 * sem `fetched_at` não dá para saber se o dado está velho.
 */
export interface CarrierEnvelope<T> {
  carrier: CarrierSlug;
  operation: CarrierOperation;
  ok: boolean;
  data: T | null;
  error: CarrierError | null;
  raw: unknown;
  fetched_at: string;
  latency_ms: number;
  request_id?: string;
  /**
   * Etapa 030: quantas vezes a transportadora foi chamada nesta requisição
   * (1 = sem retentativa). É a evidência de que o backoff agiu.
   */
  attempts?: number;
  /**
   * Etapa 032 do PLANO_BRASPRESS: ambiente que respondeu (`hml`/`prd`).
   * Só o adaptador que declara ambiente preenche; para os demais o campo
   * não aparece, então quem já lia o envelope não muda.
   */
  environment?: string;
}

export interface CarrierContext {
  requestId?: string;
  /** Tempo máximo desta chamada; o adaptador não deve passar disso. */
  timeoutMs?: number;
  signal?: AbortSignal;
  /** Ensaio: calcula e devolve nada sem escrever na transportadora. */
  dryRun?: boolean;
  userId?: string;
  /** Etapa 029: chave que identifica esta escrita (repetição devolve o mesmo). */
  idempotencyKey?: string;
  /**
   * Etapa 015: configuração da transportadora lida de `transportadoras`
   * (modal e tipo de frete padrão, limite de peso por modal). `null`/ausente
   * significa "sem configuração no banco" — o adaptador cai no ambiente.
   */
  carrierConfig?: ConfigTransportadoraCotacao | null;
  /**
   * E107: credenciais salvas na tela, por nome de chave. Vencem o ambiente; so o
   * adaptador que chama a transportadora direto (Braspress) precisa delas.
   */
  credenciais?: Record<string, string>;
}

export interface CarrierHandlerResult<T> {
  data: T;
  raw?: unknown;
  /** Aviso não fatal (ex.: transportadora respondeu sem prazo). */
  warning?: string;
  /** Ambiente que respondeu (`hml`/`prd`), quando o adaptador declara um. */
  environment?: string;
}

export type CarrierHandler<T = unknown> = (
  input: unknown,
  context: CarrierContext,
) => Promise<CarrierHandlerResult<T>>;

export interface CarrierAdapter {
  readonly slug: CarrierSlug;
  readonly label: string;
  readonly operations: readonly CarrierOperation[];
  supports(operation: CarrierOperation): boolean;
  execute(
    operation: CarrierOperation,
    input: unknown,
    context?: CarrierContext,
  ): Promise<CarrierEnvelope<unknown>>;
}

export interface CarrierDefinition {
  slug: CarrierSlug;
  label: string;
  operations: readonly CarrierOperation[];
  handlers: Partial<Record<CarrierOperation, CarrierHandler>>;
}

/** 5xx e 429 são instabilidade; 4xx é pedido errado e repetir piora. */
export function isRetryableStatus(status?: number): boolean {
  if (status === undefined) return false;
  return status === 429 || status === 408 || status >= 500;
}

function lerStatus(causa: unknown): number | undefined {
  if (!causa || typeof causa !== "object") return undefined;
  const candidato = causa as { status?: unknown; httpStatus?: unknown };
  const bruto = candidato.status ?? candidato.httpStatus;
  return typeof bruto === "number" && Number.isFinite(bruto) ? bruto : undefined;
}

/**
 * Converte qualquer coisa lançada em erro do contrato. O gateway precisa
 * responder sempre no mesmo formato — um `throw` de biblioteca não pode virar
 * corpo de resposta diferente por transportadora.
 */
export function normalizeCarrierError(
  causa: unknown,
  httpStatus?: number,
): CarrierError {
  const status = httpStatus ?? lerStatus(causa);

  if (causa && typeof causa === "object") {
    const objeto = causa as {
      code?: unknown;
      message?: unknown;
      name?: unknown;
      carrierCode?: unknown;
      retryAfterMs?: unknown;
      detail?: unknown;
    };
    const message =
      typeof objeto.message === "string" && objeto.message.trim()
        ? objeto.message
        : "Falha ao chamar a transportadora";
    const code =
      typeof objeto.code === "string" && objeto.code.trim()
        ? objeto.code
        : typeof objeto.name === "string" && objeto.name !== "Error"
          ? objeto.name
          : status !== undefined
            ? `http_${status}`
            : "erro_desconhecido";

    return {
      code,
      message,
      retryable: isRetryableStatus(status),
      ...(status !== undefined ? { httpStatus: status } : {}),
      ...(typeof objeto.carrierCode === "string"
        ? { carrierCode: objeto.carrierCode }
        : {}),
      ...(typeof objeto.retryAfterMs === "number" &&
      Number.isFinite(objeto.retryAfterMs) &&
      objeto.retryAfterMs >= 0
        ? { retryAfterMs: objeto.retryAfterMs }
        : {}),
      ...(objeto.detail !== undefined ? { detail: objeto.detail } : {}),
    };
  }

  return {
    code: status !== undefined ? `http_${status}` : "erro_desconhecido",
    message:
      typeof causa === "string" && causa.trim()
        ? causa
        : "Falha ao chamar a transportadora",
    retryable: isRetryableStatus(status),
    ...(status !== undefined ? { httpStatus: status } : {}),
  };
}

export interface CreateEnvelopeArgs<T> {
  carrier: CarrierSlug;
  operation: CarrierOperation;
  data?: T | null;
  error?: CarrierError | null;
  raw?: unknown;
  latencyMs?: number;
  requestId?: string;
  fetchedAt?: string;
  environment?: string;
}

/** Monta a resposta no formato do contrato (nunca devolve campo faltando). */
export function createCarrierEnvelope<T>(
  args: CreateEnvelopeArgs<T>,
): CarrierEnvelope<T> {
  const error = args.error ?? null;
  return {
    carrier: args.carrier,
    operation: args.operation,
    ok: error === null,
    data: error === null ? (args.data ?? null) : null,
    error,
    raw: args.raw ?? null,
    fetched_at: args.fetchedAt ?? new Date().toISOString(),
    latency_ms: Math.max(0, Math.round(args.latencyMs ?? 0)),
    ...(args.requestId ? { request_id: args.requestId } : {}),
    ...(args.environment ? { environment: args.environment } : {}),
  };
}

const ERRO_NAO_SUPORTADA = "operacao_nao_suportada";

/**
 * Declara um adaptador e valida a declaração na hora. Erro de declaração é bug
 * de código e precisa quebrar a CI, não a tela do operador.
 */
export function defineCarrierAdapter(def: CarrierDefinition): CarrierAdapter {
  const declaradas = new Set<CarrierOperation>(def.operations);
  const semHandler = def.operations.filter((op) => !def.handlers[op]);
  if (semHandler.length > 0) {
    throw new Error(
      `Adaptador ${def.slug} declara operação sem handler: ${semHandler.join(", ")}`,
    );
  }
  const handlersExtras = Object.keys(def.handlers).filter(
    (op) => !declaradas.has(op as CarrierOperation),
  );
  if (handlersExtras.length > 0) {
    throw new Error(
      `Adaptador ${def.slug} tem handler de operação não declarada: ${handlersExtras.join(", ")}`,
    );
  }

  return {
    slug: def.slug,
    label: def.label,
    operations: [...def.operations],
    supports: (operation) => declaradas.has(operation),
    async execute(operation, input, context = {}) {
      const inicio = Date.now();
      const naoSuportada = (): CarrierEnvelope<unknown> =>
        createCarrierEnvelope({
          carrier: def.slug,
          operation,
          error: {
            code: ERRO_NAO_SUPORTADA,
            message: `${def.label} não faz ${operation}`,
            retryable: false,
          },
          latencyMs: Date.now() - inicio,
          requestId: context.requestId,
        });

      if (!declaradas.has(operation)) return naoSuportada();
      const handler = def.handlers[operation];
      if (!handler) return naoSuportada();

      try {
        const resultado = await handler(input, context);
        return createCarrierEnvelope({
          carrier: def.slug,
          operation,
          data: resultado.data,
          raw: resultado.raw,
          latencyMs: Date.now() - inicio,
          requestId: context.requestId,
          environment: resultado.environment,
        });
      } catch (causa) {
        return createCarrierEnvelope({
          carrier: def.slug,
          operation,
          error: normalizeCarrierError(causa),
          latencyMs: Date.now() - inicio,
          requestId: context.requestId,
        });
      }
    },
  };
}
