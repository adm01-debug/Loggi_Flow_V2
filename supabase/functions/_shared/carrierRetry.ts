/**
 * Perfil de tempo e retentativa por transportadora — etapa 030 do
 * PLANO_TRANSPORTADORAS_200_ETAPAS.
 *
 * Só a leitura é repetida. Escrita (`book`, `pickup`, `cancel`, `proof`) nunca
 * é repetida aqui: mesmo com a guarda de idempotência da etapa 029, quem decide
 * repetir uma escrita é o chamador, que sabe se a primeira resposta chegou.
 *
 * Módulo puro (sem `Deno.*` e sem I/O): o `carrierGateway` injeta o `sleep`.
 */
import {
  type CarrierEnvelope,
  type CarrierOperation,
  type CarrierSlug,
} from "./carrierAdapter.ts";

export interface RetryProfile {
  /** Chamadas totais permitidas (1 = sem retentativa). */
  attempts: number;
  /** Tempo máximo de cada tentativa, repassado no `CarrierContext.timeoutMs`. */
  timeoutMs: number;
  /** Primeiro atraso; dobra a cada tentativa. */
  baseDelayMs: number;
  /** Teto do atraso, para não segurar a resposta do gateway. */
  maxDelayMs: number;
}

/**
 * Perfis pelo comportamento real das edges:
 * - Rodonaves/RTE é a que mais cai por instabilidade e a cotação é cara; vale
 *   mais uma tentativa com espera curta.
 * - Melhor Envio agrega várias transportadoras e responde devagar (timeout
 *   maior evita "tempo esgotado" falso), mas repetir é caro: duas tentativas.
 * - Lalamove responde rápido; duas tentativas bastam.
 * - Braspress não documenta limite de taxa (plano Braspress, achado B7): perfil
 *   como o da Rodonaves, mas com 429 tratado pelo header: quando a API manda
 *   `Retry-After`, é a espera dele que vale; sem header, vale o backoff daqui.
 *   Duas tentativas evitam rajada sem resposta (etapa 028).
 * - Total Express e frota não têm edge ainda: perfil neutro.
 */
export const PERFIS_RETENTATIVA: Readonly<Record<CarrierSlug, RetryProfile>> = {
  rodonaves: { attempts: 3, timeoutMs: 15_000, baseDelayMs: 300, maxDelayMs: 2_000 },
  lalamove: { attempts: 2, timeoutMs: 12_000, baseDelayMs: 250, maxDelayMs: 1_000 },
  "melhor-envio": { attempts: 2, timeoutMs: 20_000, baseDelayMs: 400, maxDelayMs: 1_500 },
  braspress: { attempts: 2, timeoutMs: 15_000, baseDelayMs: 300, maxDelayMs: 1_500 },
  "total-express": { attempts: 2, timeoutMs: 15_000, baseDelayMs: 300, maxDelayMs: 1_000 },
  frota: { attempts: 1, timeoutMs: 10_000, baseDelayMs: 0, maxDelayMs: 0 },
};

/** Operações que mudam algo na transportadora — espelho de `OPERACOES_ESCRITA`. */
const OPERACOES_ESCRITA: readonly CarrierOperation[] = ["book", "pickup", "cancel", "proof"];

export function perfilDe(slug: CarrierSlug): RetryProfile {
  return PERFIS_RETENTATIVA[slug] ?? PERFIS_RETENTATIVA.frota;
}

/** Só leitura pode ser repetida automaticamente. */
export function podeRepetir(operation: CarrierOperation): boolean {
  return !OPERACOES_ESCRITA.includes(operation);
}

/**
 * Códigos em que repetir não muda nada: a operação não existe, o payload está
 * errado ou o circuito está aberto (a próxima tentativa cairia no mesmo estado).
 */
const CODES_SEM_RETENTATIVA: readonly string[] = [
  "operacao_nao_suportada",
  "pedido_sem_id",
  "circuito_aberto",
  "payload_invalido",
];

export function deveRepetir(args: {
  envelope: CarrierEnvelope<unknown>;
  operation: CarrierOperation;
  tentativa: number;
  perfil: RetryProfile;
}): boolean {
  const { envelope, operation, tentativa, perfil } = args;
  if (envelope.ok) return false;
  if (tentativa >= perfil.attempts) return false;
  if (!podeRepetir(operation)) return false;
  const erro = envelope.error;
  if (!erro || !erro.retryable) return false;
  return !CODES_SEM_RETENTATIVA.includes(erro.code);
}

/**
 * Backoff exponencial com jitter limitado a 25% do atraso. O jitter é
 * determinístico em `tentativa` + `semente`, para o teste prever o valor.
 */
export function atrasoMs(tentativa: number, perfil: RetryProfile, semente = 0): number {
  if (perfil.baseDelayMs <= 0) return 0;
  const exponencial = perfil.baseDelayMs * 2 ** Math.max(0, tentativa - 1);
  const teto = Math.min(exponencial, perfil.maxDelayMs);
  const jitter = (((semente * 2654435761) % 1000) / 1000) * 0.25 * teto;
  return Math.round(teto + jitter);
}

export type Sleep = (ms: number) => Promise<void>;

/**
 * Teto da espera ditada pela transportadora. Acima disso não vale segurar a
 * resposta do gateway: a chamada volta com `limite_excedido` e quem chamou
 * decide quando tentar de novo (etapa 028 do plano Braspress).
 */
export const TETO_RETRY_AFTER_MS = 5_000;

/**
 * Intervalo antes da próxima tentativa: quando a transportadora mandou
 * `Retry-After`, é ela que manda; sem ele, backoff exponencial com jitter.
 */
export function atrasoDaProxima(args: {
  tentativa: number;
  perfil: RetryProfile;
  retryAfterMs?: number;
  semente?: number;
}): number {
  if (args.retryAfterMs !== undefined) {
    return Math.min(args.retryAfterMs, TETO_RETRY_AFTER_MS);
  }
  return atrasoMs(args.tentativa, args.perfil, args.semente ?? 0);
}

/**
 * Executa uma chamada aplicando o perfil: usa o `timeoutMs` do perfil quando o
 * chamador não definiu, repete leitura em instabilidade e devolve o último
 * envelope com `attempts` preenchido e `latency_ms` somando as tentativas.
 */
export async function executarComPerfil(args: {
  slug: CarrierSlug;
  operation: CarrierOperation;
  timeoutMs?: number;
  execute: (timeoutMs: number) => Promise<CarrierEnvelope<unknown>>;
  sleep?: Sleep;
  semente?: number;
}): Promise<CarrierEnvelope<unknown>> {
  const perfil = perfilDe(args.slug);
  const timeoutMs = args.timeoutMs ?? perfil.timeoutMs;
  const sleep: Sleep = args.sleep ?? ((ms) => new Promise((ok) => setTimeout(ok, ms)));
  const semente = args.semente ?? 0;

  let envelope = await args.execute(timeoutMs);
  let tentativa = 1;
  let latenciaTotal = envelope.latency_ms;

  while (deveRepetir({ envelope, operation: args.operation, tentativa, perfil })) {
    const pedidaPelaTransportadora = envelope.error?.retryAfterMs;
    if (pedidaPelaTransportadora !== undefined && pedidaPelaTransportadora > TETO_RETRY_AFTER_MS) {
      break;
    }
    await sleep(
      atrasoDaProxima({
        tentativa,
        perfil,
        retryAfterMs: pedidaPelaTransportadora,
        semente: semente + tentativa,
      }),
    );
    envelope = await args.execute(timeoutMs);
    tentativa += 1;
    latenciaTotal += envelope.latency_ms;
  }

  return { ...envelope, attempts: tentativa, latency_ms: latenciaTotal };
}