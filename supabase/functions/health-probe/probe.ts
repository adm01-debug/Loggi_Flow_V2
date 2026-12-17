/**
 * Lógica pura da sonda de saúde (ficha docs/pendencias/07-13, item 1).
 *
 * Regra da casa aqui: **não existe medição inventada**. Cada serviço só gera
 * linha em `public.system_heartbeat` quando houve chamada real a ele. Serviço
 * que não deu para medir (falta de configuração, por exemplo) não ganha linha
 * nenhuma — o carimbo antigo envelhece e a tela mostra "Sem medição", que é a
 * verdade. Era o oposto disso que `record_heartbeat()` fazia: renovava
 * `last_check` a cada minuto sem tocar em serviço algum, deixando o painel
 * verde para sempre.
 */

export type ProbeStatus = "operational" | "degraded" | "down";

/** Acima disto o serviço responde, mas mal: conta como degradado, não como ok. */
export const DEGRADED_ABOVE_MS = 1_500;

/** Teto por checagem: o cron não pode ficar pendurado num serviço travado. */
export const CHECK_TIMEOUT_MS = 5_000;

/** Vai para `metadata.probe_version`: diz quem escreveu a linha. */
export const PROBE_VERSION = "health-probe-1.0.0";

/** Falha de sonda com motivo próprio (texto nosso, nunca erro cru do serviço). */
export class ProbeFailure extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "ProbeFailure";
  }
}

/** Estouro do teto de tempo de uma checagem. */
export class ProbeTimeout extends Error {
  constructor(public readonly timeoutMs: number) {
    super("timeout");
    this.name = "ProbeTimeout";
  }
}

export interface ProbeOutcome {
  ok: boolean;
  latencyMs: number;
  /** Motivo curto quando `ok` é false. */
  reason?: string;
}

/**
 * Motivo curto a partir do erro. De propósito **não** usa a mensagem crua de
 * erro de terceiro: ela pode trazer URL, header ou credencial, e isto vai para
 * uma tabela que o usuário autenticado lê.
 */
export function reasonFor(error: unknown): string {
  if (error instanceof ProbeTimeout) return "timeout";
  if (error instanceof ProbeFailure) return error.message;
  if (error instanceof Error) return `erro:${error.name}`;
  return "erro:desconhecido";
}

/**
 * Roda a checagem medindo o tempo, com teto. Devolve o resultado em vez de
 * lançar: uma checagem que falha não pode impedir as outras de serem gravadas.
 */
export async function measure(
  run: () => Promise<unknown>,
  timeoutMs: number = CHECK_TIMEOUT_MS,
  clock: () => number = () => Date.now(),
): Promise<ProbeOutcome> {
  const started = clock();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      run(),
      new Promise((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new ProbeTimeout(timeoutMs)),
          timeoutMs,
        );
      }),
    ]);
    return { ok: true, latencyMs: clock() - started };
  } catch (error) {
    return {
      ok: false,
      latencyMs: clock() - started,
      reason: reasonFor(error),
    };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Respondeu rápido = operacional; respondeu devagar = degradado; não respondeu = fora do ar. */
export function classify(
  outcome: ProbeOutcome,
  degradedAboveMs: number = DEGRADED_ABOVE_MS,
): ProbeStatus {
  if (!outcome.ok) return "down";
  return outcome.latencyMs > degradedAboveMs ? "degraded" : "operational";
}

export interface HeartbeatRow {
  service_name: string;
  status: ProbeStatus;
  latency_ms: number;
  last_check: string;
  metadata: Record<string, unknown>;
}

export interface BuiltRows {
  rows: HeartbeatRow[];
  /** Serviços sem medição nesta rodada: ficam sem linha, de propósito. */
  skipped: string[];
}

/**
 * Converte o resultado das checagens em linhas para `system_heartbeat`.
 * `null` significa "não deu para medir" e **não** gera linha.
 *
 * `version` fica fora do payload de propósito: o upsert do PostgREST só
 * atualiza as colunas enviadas, então a versão já cadastrada de cada serviço
 * sobrevive em vez de ser sobrescrita pela sonda.
 */
export function buildRows(
  results: Record<string, ProbeOutcome | null>,
  measuredAt: string,
  degradedAboveMs: number = DEGRADED_ABOVE_MS,
): BuiltRows {
  const rows: HeartbeatRow[] = [];
  const skipped: string[] = [];

  for (const [service_name, outcome] of Object.entries(results)) {
    if (!outcome) {
      skipped.push(service_name);
      continue;
    }
    rows.push({
      service_name,
      status: classify(outcome, degradedAboveMs),
      latency_ms: Math.round(outcome.latencyMs),
      last_check: measuredAt,
      metadata: {
        source: "health-probe",
        probe_version: PROBE_VERSION,
        ...(outcome.reason ? { reason: outcome.reason } : {}),
      },
    });
  }

  return { rows, skipped };
}
