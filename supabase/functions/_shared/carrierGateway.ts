// Roteador do `carrier-gateway` (etapa 026 do PLANO_TRANSPORTADORAS_200_ETAPAS).
//
// Este módulo é puro de propósito: não toca `Deno.*` nem faz I/O por conta
// própria, então o vitest importa direto (mesmo desenho de `carrierAdapter.ts`,
// etapa 025). Quem chama `Deno.serve`, valida o JWT e aplica rate limit é o
// `index.ts` da function.
//
// A garantia que o plano exige é a de que "derrubar uma transportadora não
// afeta as outras": o circuit breaker recebe o slug na chave, o `catch` é local
// e o resultado de uma transportadora nunca entra no envelope de outra.
import {
  CARRIER_OPERATIONS,
  type CarrierAdapter,
  type CarrierContext,
  type CarrierEnvelope,
  type CarrierOperation,
  type CarrierSlug,
  createCarrierEnvelope,
} from "./carrierAdapter.ts";
import { chaveDeEscrita } from "./carrierIdempotency.ts";
import { executarComPerfil, type Sleep } from "./carrierRetry.ts";
import {
  bloqueioDeOperacao,
  mensagemBloqueio,
} from "./carrierFlags.ts";
import { credenciaisConfiguradas } from "./carrierCredentials.ts";
import type { FeatureFlagRow } from "./featureFlags.ts";

/** O que a tela (etapa 035) precisa saber: quem atende e o que cada um faz. */
export interface GatewayCatalogEntry {
  slug: CarrierSlug;
  label: string;
  operations: CarrierOperation[];
  /**
   * Etapa 031: "configurado / n?o configurado" sem dizer qual valor est?. S?
   * quem monta o cat?logo conhece o `Deno.env`; o `slug` sozinho n?o basta.
   */
  credenciais?: { configurado: boolean; faltando: string[] };
}

export interface GatewayRequestBody {
  carrier?: unknown;
  operation?: unknown;
  payload?: unknown;
  dryRun?: boolean;
  /** Etapa 029: mesma chave = mesma escrita. O `index.ts` também lê o header. */
  idempotencyKey?: unknown;
}

/** Recusa antes de qualquer chamada: corpo do gateway, não envelope de transportadora. */
export interface GatewayRejection {
  ok: false;
  code: string;
  message: string;
  detail?: Record<string, unknown>;
}

export interface GatewayResult {
  status: number;
  body: CarrierEnvelope<unknown> | GatewayRejection;
}

/**
 * Executa a chamada protegida por circuito. O default é chamar direto; o
 * `index.ts` injeta `withCircuitBreaker` com a chave `carrier:<slug>`.
 */
export type BreakerRunner = (
  slug: CarrierSlug,
  call: () => Promise<CarrierEnvelope<unknown>>,
) => Promise<CarrierEnvelope<unknown>>;

const chamadaDireta: BreakerRunner = (_slug, call) => call();

/**
 * Etapa 029: opera??es que mudam algo na transportadora. S? elas passam pela
 * guarda de idempot?ncia ? leitura nunca ? bloqueada por chave repetida.
 */
export const OPERACOES_ESCRITA: readonly CarrierOperation[] = ["book", "pickup", "cancel", "proof"];

/**
 * Guarda de idempot?ncia injetada pelo `index.ts`. Devolve `repetida: true`
 * quando a chave j? foi usada, com o envelope guardado quando existir. Pura
 * aqui de prop?sito: quem fala com o banco ? o `index.ts`.
 */
export type IdempotencyGuard = (
  chave: string,
) => Promise<{ repetida: false } | { repetida: true; envelope?: CarrierEnvelope<unknown> }>;

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim().toLowerCase() : "";
}

/** Catálogo estável para UI e para o erro "transportadora desconhecida". */
export function gatewayCatalog(
  adapters: readonly CarrierAdapter[],
  env?: Record<string, string | undefined>,
): GatewayCatalogEntry[] {
  return adapters.map((adapter) => ({
    slug: adapter.slug,
    label: adapter.label,
    operations: [...adapter.operations],
    ...(env ? { credenciais: credenciaisConfiguradas(adapter.slug, env) } : {}),
  }));
}

export function resolveAdapter(
  adapters: readonly CarrierAdapter[],
  carrier: unknown,
): CarrierAdapter | null {
  const slug = texto(carrier);
  if (!slug) return null;
  return adapters.find((adapter) => adapter.slug === slug) ?? null;
}

/**
 * Status HTTP da resposta. O envelope é sempre o mesmo; o status é o que o
 * chamador usa para decidir retentativa, e por isso não pode ser sempre 200.
 *
 * `4xx` da transportadora vira `422` (o pedido foi recusado) e nunca o `401`
 * dela, que não é falha de autenticação de quem chamou o gateway.
 */
export function statusForEnvelope(
  envelope: CarrierEnvelope<unknown>,
): number {
  if (envelope.ok) return 200;
  const erro = envelope.error;
  if (!erro) return 502;
  if (erro.code === "circuito_aberto") return 503;
  if (erro.code === "operacao_nao_suportada") return 422;
  if (erro.code === "tempo_esgotado") return 504;
  if (erro.httpStatus === 429) return 429;
  if (erro.httpStatus === 408 || erro.httpStatus === 504) return 504;
  if (erro.httpStatus !== undefined && erro.httpStatus >= 400 && erro.httpStatus < 500) {
    return 422;
  }
  return 502;
}

function rejeicao(
  status: number,
  code: string,
  message: string,
  detail?: Record<string, unknown>,
): GatewayResult {
  return { status, body: { ok: false, code, message, ...(detail ? { detail } : {}) } };
}

/**
 * Roteia `{ carrier, operation, payload }` para o adaptador certo.
 *
 * Nunca lança: qualquer falha de transporte vira envelope `ok:false` com o erro
 * normalizado, porque um adaptador que explode não pode trocar o formato da
 * resposta do gateway.
 */
export async function routeCarrierRequest(args: {
  adapters: readonly CarrierAdapter[];
  body: GatewayRequestBody;
  context?: CarrierContext;
  breaker?: BreakerRunner;
  idempotency?: IdempotencyGuard;
  /** Etapa 030: injetado no teste para não esperar o backoff de verdade. */
  retry?: { sleep?: Sleep; semente?: number };
  /** Etapa 034: flags `carrier:*` carregadas pela borda; vazio = tudo liberado. */
  flags?: readonly FeatureFlagRow[];
  /** Etapa 034: papel do usuário, para as flags com `apenas_admin`. */
  isAdmin?: boolean;
}): Promise<GatewayResult> {
  const adapter = resolveAdapter(args.adapters, args.body.carrier);
  if (!adapter) {
    return rejeicao(
      400,
      "carrier_desconhecido",
      "Transportadora não atendida por este gateway",
      {
        recebido: texto(args.body.carrier) || null,
        conhecidas: args.adapters.map((a) => a.slug),
      },
    );
  }

  const operation = texto(args.body.operation) as CarrierOperation;
  if (!CARRIER_OPERATIONS.includes(operation)) {
    return rejeicao(
      400,
      "operacao_invalida",
      "Operação não existe no contrato",
      { recebida: texto(args.body.operation) || null, validas: [...CARRIER_OPERATIONS] },
    );
  }

  // Etapa 034 — flag por transportadora e por operação. Flag ausente não
  // bloqueia: desligar uma automação aqui não exige deploy. O bloqueio vem
  // antes da idempotência para a escrita desligada não gastar a chave.
  if (args.flags) {
    const motivo = bloqueioDeOperacao(args.flags, adapter.slug, operation, {
      isAdmin: args.isAdmin,
    });
    if (motivo) {
      return rejeicao(
        503,
        motivo,
        mensagemBloqueio(motivo, adapter.slug, operation),
        { carrier: adapter.slug, operation },
      );
    }
  }

  // Etapa 029 ? chave da escrita. Vale a que o chamador manda (header ou
  // corpo); sem ela, a chave sai do conte?do normalizado, ent?o um clique
  // duplo com o mesmo corpo cai na mesma chave e n?o cria duas coletas.
  let chaveEscrita: string | undefined;
  if (args.idempotency && OPERACOES_ESCRITA.includes(operation)) {
    chaveEscrita = await chaveDeEscrita({
      carrier: adapter.slug,
      operation,
      payload: args.body.payload,
      informada: args.body.idempotencyKey,
    });
    let guarda: Awaited<ReturnType<IdempotencyGuard>>;
    try {
      guarda = await args.idempotency(chaveEscrita);
    } catch {
      // Idempot?ncia indispon?vel n?o derruba a chamada: segue sem ela, como o
      // `claimIdempotencyKey` faz em falha de infraestrutura.
      guarda = { repetida: false };
    }
    if (guarda.repetida) {
      if (guarda.envelope) {
        return {
          status: statusForEnvelope(guarda.envelope),
          body: { ...guarda.envelope, idempotent_replay: true } as CarrierEnvelope<unknown>,
        };
      }
      return rejeicao(
        409,
        "escrita_repetida",
        "Esta escrita j? foi processada com a mesma chave; aguarde a resposta anterior",
        { chave: chaveEscrita },
      );
    }
  }

  const context: CarrierContext = {
    ...args.context,
    ...(args.body.dryRun !== undefined ? { dryRun: args.body.dryRun === true } : {}),
    ...(chaveEscrita ? { idempotencyKey: chaveEscrita } : {}),
  };
  const breaker = args.breaker ?? chamadaDireta;

  let envelope: CarrierEnvelope<unknown>;
  try {
    envelope = await executarComPerfil({
      slug: adapter.slug,
      operation,
      ...(args.context?.timeoutMs !== undefined ? { timeoutMs: args.context.timeoutMs } : {}),
      ...(args.retry?.sleep ? { sleep: args.retry.sleep } : {}),
      ...(args.retry?.semente !== undefined ? { semente: args.retry.semente } : {}),
      // Cada tentativa passa pelo circuito da transportadora: se ele abrir no
      // meio do backoff, a próxima tentativa já responde `circuito_aberto`.
      execute: (timeoutMs) =>
        breaker(adapter.slug, () =>
          adapter.execute(operation, args.body.payload, { ...context, timeoutMs }),
        ).catch((causa: unknown) =>
          createCarrierEnvelope({
            carrier: adapter.slug,
            operation,
            error: {
              code: "circuito_aberto",
              message:
                causa instanceof Error ? causa.message : `Circuito aberto para ${adapter.label}`,
              retryable: true,
              detail: causa instanceof Error ? causa.name : undefined,
            },
            requestId: context.requestId,
          }),
        ),
    });
  } catch (causa) {
    // O adaptador já transforma exceção do handler em envelope; isto é a rede
    // de segurança para um `execute` que escape do contrato.
    envelope = createCarrierEnvelope({
      carrier: adapter.slug,
      operation,
      error: {
        code: "circuito_aberto",
        message:
          causa instanceof Error ? causa.message : `Circuito aberto para ${adapter.label}`,
        retryable: true,
        detail: causa instanceof Error ? causa.name : undefined,
      },
      requestId: context.requestId,
    });
  }

  return { status: statusForEnvelope(envelope), body: envelope };
}
