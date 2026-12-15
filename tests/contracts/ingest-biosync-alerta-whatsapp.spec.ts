import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const EDGE = join(process.cwd(), "supabase/functions/ingest-biosync/index.ts");
const src = readFileSync(EDGE, "utf8");

function trechoDoAlerta(): string {
  const inicio = src.indexOf('await invokeFunction("whatsapp-notification"');
  expect(inicio).toBeGreaterThan(-1);
  const fim = src.indexOf("if (!aviso.ok)", inicio);
  expect(fim).toBeGreaterThan(inicio);
  return src.slice(inicio, src.indexOf("}", fim) + 1);
}

describe("ingest-biosync: aviso crítico pelo WhatsApp interno (Zapp Web V2)", () => {
  it("usa o helper com tempo limite e não tem fetch cru", () => {
    expect(src).not.toMatch(/await fetch\(/);
    expect(src).toContain(
      'import { invokeFunction } from "../_shared/invokeFunction.ts";',
    );
    expect(trechoDoAlerta()).toContain(
      'await invokeFunction("whatsapp-notification", {',
    );
  });

  it("não depende mais do Bitrix24", () => {
    expect(src).not.toMatch(/bitrix/i);
  });

  it("manda o batimento crítico pelo canal interno", () => {
    const trecho = trechoDoAlerta();
    expect(trecho).toContain('action: "send_internal_alert"');
    expect(trecho).toContain('template: "biometria_critica"');
    expect(trecho).toContain("BPM: *${heart_rate}*");
    expect(trecho).toContain("Veículo: *${vehicle_id}*");
    expect(trecho).toContain("Motorista: *${driver_id || \"N/A\"}*");
  });

  it("falha do envio só registra o motivo, sem lançar e sem batimento no log", () => {
    expect(src).toMatch(
      /if \(!aviso\.ok\) \{\s*log\.error\("Failed to send critical biometry alert:", \{\s*reason: aviso\.reason,\s*\}\);\s*\}/,
    );
    expect(src).not.toContain("Failed to send critical biometry alert: ${heart_rate}");
  });

  it("a resposta de sucesso continua sendo a telemetria gravada", () => {
    const posAlerta = src.indexOf('invokeFunction("whatsapp-notification"');
    const posResposta = src.indexOf(
      "return new Response(JSON.stringify(telemetry)",
    );
    expect(posResposta).toBeGreaterThan(posAlerta);
    const entreAlertaEResposta = src.slice(posAlerta, posResposta);
    expect(entreAlertaEResposta).toContain(
      'log.error("Failed to send critical biometry alert:", {',
    );
    expect(entreAlertaEResposta).not.toContain("throw ");
  });
});
