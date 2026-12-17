/**
 * Contrato do health-check dos gateways Rodonaves (etapa 007).
 *
 * O plano R8 apontou que cotacao e clientes respondem em `/webapi/healthcheck`
 * (endpoints 12 e 13 de docs/ANALISE_API_RODONAVES.md) e nao em
 * `/api/healthcheck`. Como o health-check considera "online" qualquer status
 * HTTP, a rota errada nao era detectada. Aqui os paths ficam travados.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GATEWAYS_DESCONTINUADOS,
  gatewayDescontinuado,
} from "../../src/lib/rodonaves/capabilities";
import {
  separarDescontinuados,
  type GatewayHealthRow,
} from "../../src/hooks/rodonaves/useGatewayHealth";

const edge = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

const cron = readFileSync(
  join(process.cwd(), "supabase/migrations/20260901000000_cron_jobs_canonical.sql"),
  "utf8",
);

/** Extrai pares nome -> path de HEALTH_TARGETS, inclusive itens multilinha. */
function alvosDeHealth(): Record<string, string> {
  const bloco = edge.slice(
    edge.indexOf("const HEALTH_TARGETS"),
    edge.indexOf("async function persistHealth"),
  );
  const alvos: Record<string, string> = {};
  const re = /name:\s*"([a-z]+)"[\s\S]*?path:\s*"([^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(bloco)) !== null) alvos[m[1]] = m[2];
  return alvos;
}

describe("paths do health-check por gateway", () => {
  const alvos = alvosDeHealth();

  it("cobre os sete gateways em operacao", () => {
    expect(Object.keys(alvos).sort()).toEqual(
      [
        "customer",
        "payments",
        "pickup",
        "quotation",
        "selfattendance",
        "tracking",
        "unittocity",
      ].sort(),
    );
  });

  it("cotacao usa /webapi/healthcheck", () => {
    expect(alvos.quotation).toBe("/webapi/healthcheck");
  });

  it("clientes usa /webapi/healthcheck", () => {
    expect(alvos.customer).toBe("/webapi/healthcheck");
  });

  it("rastreio e coleta continuam em /api/healthcheck", () => {
    expect(alvos.tracking).toBe("/api/healthcheck");
    expect(alvos.pickup).toBe("/api/healthcheck");
  });

  it("autoatendimento continua em /webapi/healthcheck", () => {
    expect(alvos.selfattendance).toBe("/webapi/healthcheck");
  });

  it("dne nao e verificado (host sem DNS)", () => {
    expect(alvos.dne).toBeUndefined();
    expect(GATEWAYS_DESCONTINUADOS).toContain("dne");
  });
});

describe("gateway descontinuado", () => {
  it("dne e descontinuado e tracking nao e", () => {
    expect(gatewayDescontinuado("dne")).toBe(true);
    expect(gatewayDescontinuado("tracking")).toBe(false);
  });

  it("historico antigo de dne sai do uptime e vira conhecido offline", () => {
    const linha = (
      gateway: string,
      online: boolean,
      checked_at: string,
    ): GatewayHealthRow => ({
      id: `${gateway}-${checked_at}`,
      gateway,
      online,
      http_status: online ? 200 : 0,
      latency_ms: online ? 120 : 0,
      error_message: online ? null : "NXDOMAIN",
      checked_at,
    });
    const { ativos, descontinuados } = separarDescontinuados([
      linha("dne", false, "2026-12-06T10:00:00Z"),
      linha("tracking", true, "2026-12-07T10:00:00Z"),
    ]);
    expect(descontinuados.map((r) => r.gateway)).toEqual(["dne"]);
    expect(ativos.map((r) => r.gateway)).toEqual(["tracking"]);
  });
});

describe("agendamento canonico", () => {
  it("health-all com persist roda a cada 15 minutos", () => {
    expect(cron).toMatch(/rte-gateway-health-check[\s\S]{0,400}health-all/);
    expect(cron).toMatch(/health-all[\s\S]{0,200}"persist"\s*:\s*true/);
    expect(cron).toMatch(/\*\/15 \* \* \* \*/);
  });
});
