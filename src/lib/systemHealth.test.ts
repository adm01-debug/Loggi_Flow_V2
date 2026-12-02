import { describe, expect, it } from "vitest";
import {
  formatAge,
  heartbeatAgeMs,
  resolveServiceState,
  STALE_AFTER_MS,
  summarizeHealth,
} from "./systemHealth";

const NOW = Date.parse("2026-12-02T12:00:00.000Z");
const fresh = new Date(NOW - 30_000).toISOString();
const old = new Date(NOW - STALE_AFTER_MS - 1_000).toISOString();

describe("heartbeatAgeMs", () => {
  it("devolve a idade em ms", () => {
    expect(heartbeatAgeMs(fresh, NOW)).toBe(30_000);
  });

  it("devolve null sem carimbo ou com data invalida", () => {
    expect(heartbeatAgeMs(null, NOW)).toBeNull();
    expect(heartbeatAgeMs("nao e data", NOW)).toBeNull();
  });

  it("nunca devolve idade negativa", () => {
    expect(heartbeatAgeMs(new Date(NOW + 5_000).toISOString(), NOW)).toBe(0);
  });
});

describe("resolveServiceState", () => {
  it("mantem o status gravado com carimbo fresco", () => {
    expect(
      resolveServiceState(
        { service_name: "db", status: "operational", last_check: fresh },
        NOW,
      ),
    ).toBe("operational");
    expect(
      resolveServiceState(
        { service_name: "db", status: "degraded", last_check: fresh },
        NOW,
      ),
    ).toBe("degraded");
    expect(
      resolveServiceState(
        { service_name: "db", status: "down", last_check: fresh },
        NOW,
      ),
    ).toBe("down");
  });

  it("status desconhecido com carimbo fresco vira unknown", () => {
    expect(
      resolveServiceState(
        { service_name: "db", status: "sei la", last_check: fresh },
        NOW,
      ),
    ).toBe("unknown");
    expect(
      resolveServiceState(
        { service_name: "db", status: null, last_check: fresh },
        NOW,
      ),
    ).toBe("unknown");
  });

  it("carimbo velho vira stale mesmo com status operational", () => {
    expect(
      resolveServiceState(
        { service_name: "db", status: "operational", last_check: old },
        NOW,
      ),
    ).toBe("stale");
  });

  it("sem carimbo vira stale", () => {
    expect(
      resolveServiceState(
        { service_name: "db", status: "operational", last_check: null },
        NOW,
      ),
    ).toBe("stale");
  });

  it("no limite exato da tolerancia ainda nao e stale", () => {
    const limite = new Date(NOW - STALE_AFTER_MS).toISOString();
    expect(
      resolveServiceState(
        { service_name: "db", status: "operational", last_check: limite },
        NOW,
      ),
    ).toBe("operational");
  });
});

describe("summarizeHealth", () => {
  it("conta operacionais e velhos", () => {
    const resumo = summarizeHealth(
      [
        { service_name: "database", status: "operational", last_check: fresh },
        { service_name: "auth", status: "operational", last_check: old },
        { service_name: "storage", status: "down", last_check: fresh },
      ],
      NOW,
    );
    expect(resumo).toEqual({
      total: 3,
      operational: 1,
      stale: 1,
      allHealthy: false,
    });
  });

  it("allHealthy so com todos operacionais e frescos", () => {
    expect(
      summarizeHealth(
        [{ service_name: "db", status: "operational", last_check: fresh }],
        NOW,
      ).allHealthy,
    ).toBe(true);
  });

  it("lista vazia nao e saudavel (nao ha o que medir)", () => {
    expect(summarizeHealth([], NOW)).toEqual({
      total: 0,
      operational: 0,
      stale: 0,
      allHealthy: false,
    });
  });
});

describe("formatAge", () => {
  it("formata segundos, minutos, horas e dias", () => {
    expect(formatAge(5_000)).toBe("5s");
    expect(formatAge(4 * 60_000)).toBe("4min");
    expect(formatAge(2 * 3_600_000)).toBe("2h");
    expect(formatAge(3 * 86_400_000)).toBe("3d");
    expect(formatAge(null)).toBe("sem registro");
  });
});
