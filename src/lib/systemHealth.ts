/**
 * Estado real de cada serviço em `public.system_heartbeat`.
 *
 * Quem grava é a edge function `health-probe`, chamada pelo cron
 * `system-heartbeat-probe-5m` a cada 5 min: ela mede banco, storage e auth de
 * verdade e grava status + latência. Serviço que ela não conseguiu medir não
 * ganha linha nova, então o carimbo envelhece de propósito. Logo, linha com
 * `status: 'operational'` e `last_check` velho significa que a sonda **parou** —
 * não que o serviço está de pé. Sem olhar `last_check` o painel fica verde para
 * sempre, inclusive com o cron morto.
 */
export type ServiceState =
  "operational" | "degraded" | "down" | "stale" | "unknown";

/**
 * Cadência do cron `system-heartbeat-probe-5m`
 * (supabase/migrations/20261202210000_cron_health_probe.sql).
 */
export const PROBE_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Tolerância antes de considerar o carimbo velho: 3x a cadência da sonda. Uma
 * execução perdida não acusa falso; três seguidas acusam.
 */
export const STALE_AFTER_MS = 3 * PROBE_INTERVAL_MS;

export interface HeartbeatLike {
  service_name: string;
  status: string | null;
  last_check: string | null;
  latency_ms?: number | null;
}

/** Idade do carimbo em ms, ou `null` quando não há carimbo válido. */
export function heartbeatAgeMs(
  lastCheck: string | null | undefined,
  now: number,
): number | null {
  if (!lastCheck) return null;
  const parsed = Date.parse(lastCheck);
  if (Number.isNaN(parsed)) return null;
  return Math.max(0, now - parsed);
}

/**
 * Estado a exibir. `stale` vence o `status` gravado: carimbo velho (ou ausente)
 * quer dizer que ninguém mediu, então o status gravado não vale mais.
 */
export function resolveServiceState(
  service: HeartbeatLike,
  now: number,
): ServiceState {
  const age = heartbeatAgeMs(service.last_check, now);
  if (age === null || age > STALE_AFTER_MS) return "stale";

  switch (service.status) {
    case "operational":
    case "degraded":
    case "down":
      return service.status;
    default:
      return "unknown";
  }
}

export interface HealthSummary {
  total: number;
  operational: number;
  stale: number;
  /** `true` só quando há serviço e todos estão operacionais com carimbo fresco. */
  allHealthy: boolean;
}

export function summarizeHealth(
  services: readonly HeartbeatLike[],
  now: number,
): HealthSummary {
  const states = services.map((service) => resolveServiceState(service, now));
  const operational = states.filter((state) => state === "operational").length;
  const stale = states.filter((state) => state === "stale").length;

  return {
    total: services.length,
    operational,
    stale,
    allHealthy: services.length > 0 && operational === services.length,
  };
}

/** Idade em texto curto para a UI: "12s", "4min", "2h". */
export function formatAge(ageMs: number | null): string {
  if (ageMs === null) return "sem registro";
  const seconds = Math.floor(ageMs / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}
