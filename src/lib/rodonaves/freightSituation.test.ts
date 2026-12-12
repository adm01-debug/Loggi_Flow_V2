import { describe, expect, it } from "vitest";
import {
  evaluateFreightHealth,
  summarizeFreightHealth,
  situacaoDoFrete,
  type FreightSnapshot,
} from "./freightHealth";
import type { RTERawEvent } from "./eventCodes";

const NOW = new Date("2026-06-15T12:00:00Z"); // segunda-feira

function ev(eventCode: string, procedaCode: string, date: string): RTERawEvent {
  return { system: "event", eventCode, procedaCode, date };
}

function step(stepCode: string, date: string): RTERawEvent {
  return { system: "step", stepCode, date };
}

function frete(events: RTERawEvent[], days = 3): FreightSnapshot {
  return {
    id: "ETQ-1",
    emissionDate: "2026-06-08T10:00:00Z",
    expectedDeliveryDays: days,
    events,
  };
}

describe("situacaoDoFrete (etapa 063)", () => {
  it("classifica entrega como entregue", () => {
    const health = evaluateFreightHealth(
      frete([ev("3", "99", "2026-06-09T10:00:00Z"), ev("6", "1", "2026-06-10T10:00:00Z")]),
      { now: NOW },
    );
    expect(health.situation).toBe("entregue");
  });

  it("extravio tem precedência sobre atraso", () => {
    const health = evaluateFreightHealth(
      frete([
        ev("3", "99", NOW.toISOString()),
        ev("3", "9", NOW.toISOString()),
      ]),
      { now: NOW },
    );
    expect(health.situation).toBe("extravio");
    expect(health.anomalies).toContain("excecao");
  });

  it("avaria é ocorrência, não extravio", () => {
    const health = evaluateFreightHealth(
      frete([ev("3", "8", NOW.toISOString())]),
      { now: NOW },
    );
    expect(health.situation).toBe("ocorrencia");
  });

  it("EventCode 72 sem ProcedaCode conta como extravio (regra do MCP)", () => {
    const health = evaluateFreightHealth(
      frete([ev("72", "99", NOW.toISOString())]),
      { now: NOW },
    );
    expect(health.situation).toBe("extravio");
    expect(health.anomalies).toContain("excecao");
  });

  it("frete sem andamento e fora do prazo é atrasado", () => {
    const health = evaluateFreightHealth(
      frete([ev("3", "99", NOW.toISOString())], 0),
      { now: NOW },
    );
    expect(health.situation).toBe("atrasado");
  });

  it("frete sem novidade há mais de 48h é parado", () => {
    const health = evaluateFreightHealth(
      frete([ev("3", "99", "2026-06-12T10:00:00Z")], 10),
      { now: NOW },
    );
    expect(health.situation).toBe("parado");
  });

  it("coleta 204 há mais de 7 dias sem andamento vira ocorrência e parado", () => {
    const health = evaluateFreightHealth(
      frete([step("204", "2026-06-01T10:00:00Z")], 10),
      { now: NOW },
    );
    expect(health.anomalies).toContain("excecao");
    expect(health.anomalies).toContain("parado");
    expect(health.situation).toBe("ocorrencia");
  });

  it("coleta 204 recente não vira exceção", () => {
    const health = evaluateFreightHealth(
      frete([step("204", "2026-06-14T10:00:00Z")], 10),
      { now: NOW },
    );
    expect(health.anomalies).not.toContain("excecao");
    expect(health.situation).toBe("em_andamento");
  });

  it("coleta 204 que já avançou não vira exceção", () => {
    const health = evaluateFreightHealth(
      frete([step("204", "2026-06-01T10:00:00Z"), step("205", NOW.toISOString())], 10),
      { now: NOW },
    );
    expect(health.anomalies).not.toContain("excecao");
  });

  it("precedência documentada: extravio > ocorrência > atrasado > parado", () => {
    const base = { delivered: false, anomalies: [] as const, exceptions: [] };
    expect(
      situacaoDoFrete({ ...base, delivered: true, anomalies: ["atrasado"] }),
    ).toBe("entregue");
    expect(
      situacaoDoFrete({
        ...base,
        exceptions: [
          { exception: "avaria" },
          { exception: "extravio" },
        ] as never,
      }),
    ).toBe("extravio");
    expect(
      situacaoDoFrete({ ...base, anomalies: ["atrasado", "parado"] }),
    ).toBe("atrasado");
    expect(situacaoDoFrete({ ...base, anomalies: ["parado"] })).toBe("parado");
    expect(situacaoDoFrete(base)).toBe("em_andamento");
  });

  it("o resumo separa perdidos de ocorrências", () => {
    const resultados = [
      evaluateFreightHealth(frete([ev("3", "9", NOW.toISOString())]), { now: NOW }),
      evaluateFreightHealth(frete([ev("3", "8", NOW.toISOString())]), { now: NOW }),
      evaluateFreightHealth(frete([ev("6", "1", NOW.toISOString())]), { now: NOW }),
    ];
    const resumo = summarizeFreightHealth(resultados);
    expect(resumo.lost).toBe(1);
    expect(resumo.withOccurrence).toBe(1);
    expect(resumo.delivered).toBe(1);
  });
});
