import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CHAVES_CONSULTA } from "./chavesDeConsulta";

describe("CHAVES_CONSULTA (etapa 168)", () => {
  it("nao tem chave repetida", () => {
    const valores = Object.values(CHAVES_CONSULTA);
    expect(new Set(valores).size).toBe(valores.length);
  });

  it("o aviso de SLA le a mesma chave do Painel de SLA", () => {
    const raiz = join(__dirname, "..", "..");
    const hook = readFileSync(join(raiz, "src/hooks/logistics/useSLAAlerts.tsx"), "utf8");
    const painel = readFileSync(join(raiz, "src/pages/PainelSLA.tsx"), "utf8");
    expect(hook).toContain("CHAVES_CONSULTA.SLA_ENTREGAS");
    expect(painel).toContain("CHAVES_CONSULTA.SLA_ENTREGAS");
    expect(hook).not.toContain('["painel-sla-entregas"]');
    expect(painel).not.toContain('["painel-sla-entregas"]');
  });

  it("as telas migradas nao voltam a escrever a chave a mao", () => {
    const raiz = join(__dirname, "..", "..");
    const telas = [
      "src/components/analytics/OperationalPulse.tsx",
      "src/components/dashboard/SystemHealthWidget.tsx",
      "src/components/freight/DecisionAudit.tsx",
      "src/pages/PainelSLA.tsx",
      "src/pages/AdminTelemetria.tsx",
    ];
    for (const rel of telas) {
      const texto = readFileSync(join(raiz, rel), "utf8");
      expect(texto, rel).toContain("CHAVES_CONSULTA.");
      expect(texto, rel).not.toMatch(/queryKey: \["(pulse-|system-heartbeat|freight-decisions|painel-sla)/);
    }
  });
});
