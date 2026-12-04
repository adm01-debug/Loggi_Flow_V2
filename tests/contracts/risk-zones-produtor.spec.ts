/**
 * Ficha 05-09 — zonas de risco tinham consumidor e nenhum produtor.
 * Estes testes trancam (1) a regra que transforma clima em zona de risco,
 * (2) o produtor agendado no banco e (3) a tela consumindo a tabela, sem as
 * 2 zonas fixas que existiam em MapaRotas.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { avaliarClima } from "../../supabase/functions/_shared/riskZoneFromWeather";

const raiz = path.resolve(__dirname, "../..");
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), "utf8");

const clima = (extra: Record<string, unknown> = {}) => ({
  available: true,
  condition: "céu limpo",
  tempC: 25,
  humidity: 60,
  rainLast1hMm: 0,
  windMps: 2,
  summary: "Clima atual: céu limpo, 25°C",
  fetchedAt: new Date().toISOString(),
  ...extra,
});

describe("avaliarClima", () => {
  it("nao cria zona quando o clima esta seguro", () => {
    expect(avaliarClima(clima())).toBeNull();
  });

  it("nao cria zona quando o clima nao esta disponivel", () => {
    expect(
      avaliarClima(clima({ available: false, rainLast1hMm: 50 })),
    ).toBeNull();
  });

  it("escala por chuva: media, alta e critica", () => {
    expect(avaliarClima(clima({ rainLast1hMm: 3 }))?.severity).toBe("medium");
    expect(avaliarClima(clima({ rainLast1hMm: 8 }))?.severity).toBe("high");
    expect(avaliarClima(clima({ rainLast1hMm: 20 }))?.severity).toBe(
      "critical",
    );
  });

  it("escala por vento e usa o pior dos dois fatores", () => {
    expect(avaliarClima(clima({ windMps: 11 }))?.severity).toBe("medium");
    const ambos = avaliarClima(clima({ rainLast1hMm: 8, windMps: 26 }));
    expect(ambos?.severity).toBe("critical");
    expect(ambos?.cause).toContain("chuva forte");
    expect(ambos?.cause).toContain("vento");
  });

  it("trovoada sobe para high e sempre traz acao sugerida", () => {
    const risco = avaliarClima(clima({ condition: "thunderstorm with rain" }));
    expect(risco?.severity).toBe("high");
    expect(risco?.suggested_action).toBeTruthy();
    expect(risco?.ttlHours).toBeGreaterThan(0);
  });
});

describe("produtor agendado", () => {
  const migration = ler(
    "supabase/migrations/20261203220000_risk_zones_produtor.sql",
  );

  it("agenda risk-zones-sync chamando sync-risk-zones", () => {
    expect(migration).toContain("cron.schedule");
    expect(migration).toContain("'risk-zones-sync'");
    expect(migration).toContain("/functions/v1/sync-risk-zones");
    expect(migration).toContain("x-internal-secret");
  });

  it("a function so escreve com POST e autenticacao interna", () => {
    const fn = ler("supabase/functions/sync-risk-zones/index.ts");
    expect(fn).toContain("requireInternalSecret");
    expect(fn).toContain("status: 405");
    expect(fn).toContain("expires_at");
    expect(fn).toContain('from("risk_zones")');
  });
});

describe("tela do mapa", () => {
  const pagina = ler("src/pages/MapaRotas.tsx");

  it("consome as zonas reais pelo hook", () => {
    expect(pagina).toContain("useMapWeatherSync()");
    expect(pagina).toContain("zonasClimaticas");
  });

  it("nao voltou a usar zonas fixas", () => {
    expect(pagina).not.toContain("center: [-46.6333, -23.5505]");
  });
});
