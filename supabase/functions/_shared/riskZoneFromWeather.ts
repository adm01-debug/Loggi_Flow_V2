/**
 * Regra de negócio: transforma o clima real de um ponto (OpenWeather, via
 * `_shared/weather.ts`) em uma zona de risco, ou em `null` quando não há risco.
 *
 * Módulo puro (sem Deno/Supabase) para ser testável no vitest e para que o
 * produtor (`sync-risk-zones`) e os testes usem exatamente a mesma regra.
 */

export type RiskSeverity = "low" | "medium" | "high" | "critical";

export interface WeatherInput {
  available: boolean;
  condition?: string;
  tempC?: number;
  humidity?: number;
  rainLast1hMm?: number;
  windMps?: number;
  summary: string;
  fetchedAt: string;
}

export interface RiskZoneDraft {
  severity: RiskSeverity;
  cause: string;
  suggested_action: string;
  /** Validade em horas a partir da captura: cobre a próxima janela do cron. */
  ttlHours: number;
}

/** Limites (m/s) da escala de vento usada pelo painel de mapas. */
export const LIMIARES = {
  chuva: { media: 2.5, alta: 7.5, critica: 15 },
  vento: { media: 10, alta: 17, critica: 25 },
};

const ACAO: Record<RiskSeverity, string> = {
  low: "Monitorar a rota; manter plano de entrega.",
  medium: "Avisar o motorista e prever janela extra de 30 min por ponto.",
  high: "Reavaliar a rota: reprogramar trechos e acionar a central.",
  critical: "Suspender a rota na região até o fim do evento climático.",
};

function pior(a: RiskSeverity, b: RiskSeverity): RiskSeverity {
  const ordem: RiskSeverity[] = ["low", "medium", "high", "critical"];
  return ordem.indexOf(a) >= ordem.indexOf(b) ? a : b;
}

/**
 * Classifica risco climático. Retorna `null` quando o clima não está disponível
 * (sem chave, falha externa) ou quando a condição é considerada segura.
 */
export function avaliarClima(clima: WeatherInput): RiskZoneDraft | null {
  if (!clima?.available) return null;

  const chuva = Number(clima.rainLast1hMm ?? 0) || 0;
  const vento = Number(clima.windMps ?? 0) || 0;
  const condicao = (clima.condition ?? "").toLowerCase();
  let severidade: RiskSeverity = "low";
  const causas: string[] = [];

  if (chuva >= LIMIARES.chuva.critica) {
    severidade = pior(severidade, "critical");
    causas.push(`chuva torrencial (${chuva.toFixed(1)} mm/h)`);
  } else if (chuva >= LIMIARES.chuva.alta) {
    severidade = pior(severidade, "high");
    causas.push(`chuva forte (${chuva.toFixed(1)} mm/h)`);
  } else if (chuva >= LIMIARES.chuva.media) {
    severidade = pior(severidade, "medium");
    causas.push(`chuva moderada (${chuva.toFixed(1)} mm/h)`);
  }

  if (vento >= LIMIARES.vento.critica) {
    severidade = pior(severidade, "critical");
    causas.push(`vento de ${vento.toFixed(0)} m/s`);
  } else if (vento >= LIMIARES.vento.alta) {
    severidade = pior(severidade, "high");
    causas.push(`vento de ${vento.toFixed(0)} m/s`);
  } else if (vento >= LIMIARES.vento.media) {
    severidade = pior(severidade, "medium");
    causas.push(`vento de ${vento.toFixed(0)} m/s`);
  }

  if (condicao.includes("thunderstorm")) {
    severidade = pior(severidade, "high");
    causas.push("trovoada");
  }

  if (causas.length === 0) return null;

  return {
    severity: severidade,
    cause: causas.join(", "),
    suggested_action: ACAO[severidade],
    ttlHours: severidade === "critical" || severidade === "high" ? 2 : 4,
  };
}
