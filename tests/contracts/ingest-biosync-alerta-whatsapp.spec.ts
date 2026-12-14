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

describe("ingest-biosync: aviso crítico pelo WhatsApp (substitui o Bitrix24)", () => {
  it("usa o helper com tempo limite e não tem fetch cru", () => {
    expect(src).not.toMatch(/await fetch\(/);
    expect(src).toContain(
      'import { invokeFunction } from "../_shared/invokeFunction.ts";',
    );
    expect(trechoDoAlerta()).toContain(
      'await invokeFunction("whatsapp-notification", {',
    );
  });

  it("não chama mais a edge do Bitrix24", () => {
    expect(src).not.toContain("bitrix24-integration");
    expect(src).not.toContain('action: "notify_alert"');
  });

  it("envia a mensagem crítica pela ação send_custom do WhatsApp", () => {
    const trecho = trechoDoAlerta();
    expect(trecho).toContain('action: "send_custom"');
    expect(trecho).toContain("CRITICAL HEART RATE: ${heart_rate} BPM");
    expect(trecho).toContain("vehicle_id");
    expect(trecho).toContain("driver_id");
  });

  it("destino vem do secret OPS_ALERT_WHATSAPP", () => {
    expect(src).toContain('Deno.env.get("OPS_ALERT_WHATSAPP")');
    expect(src).toContain("phone: destino");
    // Sem o secret o alerta não pode virar uma chamada com telefone vazio.
    expect(src).toMatch(
      /if \(!destino\) \{\s*\/\/[^\n]*\n\s*\/\/[^\n]*\n\s*log\.error\("Alerta critico sem destino: OPS_ALERT_WHATSAPP ausente"/,
    );
  });

  it("falha do envio só registra o motivo, sem lançar", () => {
    expect(src).toMatch(
      /if \(!aviso\.ok\) \{\s*log\.error\("Falha ao avisar WhatsApp:", \{ reason: aviso\.reason \}\);\s*\}/,
    );
  });

  it("a resposta de sucesso continua sendo a telemetria gravada", () => {
    const posAlerta = src.indexOf('invokeFunction("whatsapp-notification"');
    const posResposta = src.indexOf(
      "return new Response(JSON.stringify(telemetry)",
    );
    expect(posResposta).toBeGreaterThan(posAlerta);
    expect(src.slice(posAlerta, posResposta)).not.toContain("throw ");
  });
});
