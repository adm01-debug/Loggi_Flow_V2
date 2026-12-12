import type { UnifiedShipment } from "@/hooks/logistics/useUnifiedTracking";
import {
  evaluateFreightHealth,
  type FreightSnapshot,
  type FreightSituation,
} from "./freightHealth";
import type { RTERawEvent } from "./eventCodes";

/**
 * Etapa 063/064 — ponte entre o envio unificado da tela e o motor de
 * anomalias `freightHealth`.
 *
 * A Central de Rastreamento mistura entrega e coleta de todas as
 * transportadoras; o motor só decide sobre a trilha, então a ponte converte os
 * eventos normalizados (`TrackingEvent`) para o formato cru da RTE e usa a
 * previsão de entrega como prazo previsto.
 */

export type SituacaoDaRemessa = FreightSituation;

export const ROTULO_SITUACAO: Readonly<
  Record<SituacaoDaRemessa, { rotulo: string; classe: string }>
> = {
  entregue: {
    rotulo: "Entregue",
    classe: "bg-success/10 text-success border-success/20",
  },
  em_andamento: {
    rotulo: "Em andamento",
    classe: "bg-primary/10 text-primary border-primary/20",
  },
  parado: {
    rotulo: "Parado",
    classe: "bg-warning/10 text-warning border-warning/20",
  },
  atrasado: {
    rotulo: "Atrasado",
    classe: "bg-destructive/10 text-destructive border-destructive/20",
  },
  ocorrencia: {
    rotulo: "Ocorrência",
    classe: "bg-warning/10 text-warning border-warning/20",
  },
  extravio: {
    rotulo: "Extravio",
    classe: "bg-destructive/10 text-destructive border-destructive/20",
  },
};

/** Fases conhecidas do envio unificado → EventCode da RTE. */
const FASE_PARA_EVENT_CODE: Readonly<Record<string, string>> = {
  coletado: "0",
  transferencia: "1",
  distribuicao: "1.1",
  no_destino: "2",
  em_rota: "3",
  entregue: "6",
};

function eventosDaRemessa(envio: UnifiedShipment): RTERawEvent[] {
  const events = envio.events ?? [];
  const brutos: RTERawEvent[] = [];
  for (const evento of events.slice().sort((a, b) => a.timestamp.localeCompare(b.timestamp))) {
    const codigo = FASE_PARA_EVENT_CODE[evento.status];
    if (!codigo) {
      // Sem status mapeado ainda dá para detectar exceção pela severidade.
      if (evento.severity === "error") {
        brutos.push({
          system: "event",
          eventCode: "3",
          procedaCode: "8",
          date: evento.timestamp,
        });
      }
      continue;
    }
    brutos.push({
      system: "event",
      eventCode: codigo,
      procedaCode: evento.severity === "success" ? "1" : "99",
      date: evento.timestamp,
    });
  }
  return brutos;
}

/** Dias úteis previstos a partir da previsão de entrega informada. */
function prazoPrevisto(envio: UnifiedShipment, agora: Date): number {
  if (!envio.previsao) return 0;
  const previsao = new Date(envio.previsao);
  if (Number.isNaN(previsao.getTime())) return 0;
  return Math.max(0, Math.ceil((previsao.getTime() - agora.getTime()) / 86_400_000));
}

/**
 * Classifica um envio da Central de Rastreamento.
 *
 * Envio sem trilha nenhuma e sem atraso conhecido fica "em_andamento": não há
 * evidência suficiente para acusar parado ou atrasado.
 */
export function avaliarSituacaoDaRemessa(
  envio: UnifiedShipment,
  agora: Date = new Date(),
): SituacaoDaRemessa {
  if (envio.status === "entregue" || envio.status === "finalizado") {
    return "entregue";
  }
  const eventos = eventosDaRemessa(envio);
  if (eventos.length === 0) {
    return envio.atrasado ? "atrasado" : "em_andamento";
  }
  const snapshot: FreightSnapshot = {
    id: envio.id,
    emissionDate: eventos[0].date ?? agora.toISOString(),
    expectedDeliveryDays: prazoPrevisto(envio, new Date(eventos[0].date ?? agora)),
    events: eventos,
  };
  const saude = evaluateFreightHealth(snapshot, { now: agora });
  if (saude.situation === "em_andamento" && envio.atrasado) return "atrasado";
  return saude.situation;
}
