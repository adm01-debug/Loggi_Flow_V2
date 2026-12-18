import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Etapa 146 do plano frontend/contratos: evento de segurança do front vai pela
 * edge `log-security-event`, nunca por insert direto na tabela. A edge é quem
 * lê `x-forwarded-for` (o IP real) e quem dispara e-mail/Slack quando a
 * severidade pede. Insert direto grava a linha e não aciona nada — era o caso
 * de MFA, passkeys e circuit breaker, e o alerta crítico do circuito aberto
 * nunca saía.
 *
 * Este contrato impede a volta do insert direto nesses arquivos.
 */

const ARQUIVOS = [
  "src/hooks/auth/useMFA.ts",
  "src/hooks/auth/useWebAuthn.tsx",
  "src/services/resilience/CircuitBreaker.ts",
  "src/components/layout/Header.tsx",
];

function fonte(caminho: string): string {
  return readFileSync(join(process.cwd(), caminho), "utf8");
}

describe("evento de segurança do front passa pela edge", () => {
  for (const caminho of ARQUIVOS) {
    it(`${caminho} não escreve direto em security_events`, () => {
      const texto = fonte(caminho);
      expect(texto).not.toMatch(/from\(\s*["']security_events["']\s*\)/);
    });

    it(`${caminho} usa registrarEventoSeguranca`, () => {
      expect(fonte(caminho)).toContain("registrarEventoSeguranca(");
    });
  }

  it("o circuit breaker registra OPEN como critical, que é o nível que alerta", () => {
    const texto = fonte("src/services/resilience/CircuitBreaker.ts");
    expect(texto).toContain(
      "severity: newState === 'OPEN' ? 'critical' : 'warning'",
    );
  });

  it("o hook de eventos reaproveita a mesma função, sem duplicar o fallback", () => {
    const texto = fonte("src/hooks/security/useSecurityEvents.ts");
    expect(texto).toContain("registrarEventoSeguranca(event)");
    // A leitura dos eventos continua direto na tabela; o que não pode voltar é
    // a escrita montada à mão dentro do hook.
    expect(texto).not.toContain('invoke(\'log-security-event\'');
  });
});
