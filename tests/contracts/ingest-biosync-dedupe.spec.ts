import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildEventKey } from "../../supabase/functions/_shared/eventKey";

const EDGE = join(process.cwd(), "supabase/functions/ingest-biosync/index.ts");
const src = readFileSync(EDGE, "utf8");

/** Trecho entre a reivindicacao da chave e o insert da telemetria. */
function trechoDedupe(): string {
  const inicio = src.indexOf("const eventKey = await buildEventKey(");
  expect(inicio).toBeGreaterThan(-1);
  const fim = src.indexOf(".from(\"bio_sync_telemetry\")", inicio);
  expect(fim).toBeGreaterThan(inicio);
  return src.slice(inicio, fim);
}

describe("ingest-biosync: dedupe da telemetria (etapa 199, B-08)", () => {
  it("usa o helper compartilhado em vez de dedupe proprio", () => {
    expect(src).toContain(
      'import { buildEventKey, claimIdempotencyKey } from "../_shared/idempotency.ts";',
    );
    expect(src).toContain("await claimIdempotencyKey(eventKey.provider, eventKey.id)");
    // Nao inventa tabela de marcador nem chave caseira.
    expect(src).not.toContain("idempotency_keys");
    expect(src).not.toMatch(/const\s+\w*[Kk]ey\s*=\s*\$\{/);
  });

  it("a chave vem de identificadores estaveis e do horario DO EVENTO", async () => {
    const trecho = trechoDedupe();
    expect(trecho).toContain('await buildEventKey(');
    expect(trecho).toContain('"biosync"');
    expect(trecho).toContain("[vehicle_id, driver_id, eventTime],");
    // Horario do corpo, nunca o relogio do servidor (esse anula a dedupe — B-02).
    expect(trecho).toContain("body.event_time");
    expect(trecho).toContain("body.timestamp");
    expect(trecho).not.toContain("new Date(");

    // Mesmo evento, duas chamadas: a chave tem de bater.
    const a = await buildEventKey("biosync", ["veic-1", "mot-1", "2026-11-25T10:00:00Z"], {});
    const b = await buildEventKey("biosync", ["veic-1", "mot-1", "2026-11-25T10:00:00Z"], {});
    expect(a?.key).toBe(b?.key);
  });

  it("sem horario de evento cai no hash do corpo, nao em valor aleatorio", async () => {
    expect(trechoDedupe()).toContain("body,");
    const corpo = { driver_id: "mot-1", vehicle_id: "veic-1", heart_rate: 130 };
    const um = await buildEventKey("biosync", ["veic-1", "mot-1", null], corpo);
    const dois = await buildEventKey("biosync", ["veic-1", "mot-1", null], corpo);
    expect(um?.key).toBe(dois?.key);
    expect(um?.id).toMatch(/^veic-1-mot-1-sha256-[0-9a-f]{32}$/);
  });

  it("reivindica a chave ANTES de gravar telemetria, alerta e Bitrix24", () => {
    const posChave = src.indexOf("await claimIdempotencyKey(");
    const posTelemetria = src.indexOf('from("bio_sync_telemetry")');
    const posTactical = src.indexOf('from("nexus_tactical_logs")');
    const posBitrix = src.indexOf('invokeFunction("bitrix24-integration"');
    for (const pos of [posTelemetria, posTactical, posBitrix]) expect(pos).toBeGreaterThan(-1);
    expect(posChave).toBeLessThan(posTelemetria);
    expect(posChave).toBeLessThan(posTactical);
    expect(posChave).toBeLessThan(posBitrix);
  });

  it("duplicata responde 200 com duplicate:true, para o dispositivo nao reenviar", () => {
    const trecho = src.slice(
      src.indexOf("const idem = await claimIdempotencyKey("),
      src.indexOf('from("bio_sync_alert_rules")'),
    );
    expect(trecho).toContain("if (idem.duplicate) {");
    expect(trecho).toContain("duplicate: true");
    expect(trecho).toContain("status: 200");
    expect(trecho).not.toMatch(/status: (4\d\d|5\d\d)/);
  });

  it("nao expoe o valor medido em texto claro na chave (LGPD)", () => {
    const trecho = trechoDedupe();
    expect(trecho).not.toContain("heart_rate");
    expect(trecho).not.toContain("fatigue_index");
    expect(trecho).not.toContain("${heart_rate}");
  });

  it("a telemetria continua sendo gravada e devolvida", () => {
    expect(src).toContain("heart_rate, // validado");
    expect(src).toContain('return new Response(JSON.stringify(telemetry)');
  });
});
