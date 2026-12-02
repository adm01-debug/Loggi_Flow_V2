import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const main = readFileSync(join(process.cwd(), "src/main.tsx"), "utf8");

// `tracesSampleRate` sem `browserTracingIntegration()` não gera transação
// nenhuma: o Sentry recebia só erro, e os Web Vitals (LCP/CLS/INP) nunca eram
// enviados, embora a configuração parecesse medir performance.
describe("Sentry: tracing de browser ligado", () => {
  it("a init usa browserTracingIntegration", () => {
    expect(main).toContain("Sentry.browserTracingIntegration()");
    expect(main).toMatch(/integrations:\s*\[/);
  });

  it("tracesSampleRate continua definido", () => {
    expect(main).toMatch(/tracesSampleRate:\s*[\d.]+/);
  });

  it("segue opt-in: nada é inicializado sem VITE_SENTRY_DSN", () => {
    expect(main).toContain("const sentryDsn = import.meta.env.VITE_SENTRY_DSN");
    const i = main.indexOf("if (sentryDsn)");
    const j = main.indexOf("Sentry.init(");
    expect(i).toBeGreaterThan(-1);
    expect(j).toBeGreaterThan(i);
  });
});
