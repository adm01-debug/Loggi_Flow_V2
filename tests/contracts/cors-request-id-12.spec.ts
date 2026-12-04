import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Ficha 10-02, item 3 (seguimento): estas doze funcoes ainda montavam o CORS pela
// constante estatica `corsHeaders`, entao nem o log nem a resposta carregavam o
// `x-request-id` — um erro de tela nao tinha como ser ligado a execucao que falhou.
// Agora resolvem pela `getCorsHeaders(req)`, que gera/valida o id uma vez por request.
// O teste trava a volta: reintroduzir a constante estatica reprova aqui.
const FUNCOES = [
  "accuracy-meta-monitor",
  "ai-logistics-assistant",
  "check-rate-limit",
  "evolution-whatsapp",
  "lalamove-api",
  "lalamove-tracking",
  "lalamove-webhook",
  "lgpd-erase-user",
  "predict-delays",
  "predict-delays-scheduled",
  "scheduled-reports",
  "smart-carrier-selection",
];

const ler = (fn: string) =>
  readFileSync(
    join(process.cwd(), `supabase/functions/${fn}/index.ts`),
    "utf8",
  );

describe("ficha 10-02: x-request-id chega a log e resposta", () => {
  for (const fn of FUNCOES) {
    describe(fn, () => {
      const src = ler(fn);

      it("importa o helper e nao a constante estatica", () => {
        expect(src).toMatch(
          /import \{ getCorsHeaders \} from ['"]\.\.\/_shared\/cors\.ts['"]/,
        );
        expect(src).not.toMatch(
          /import \{[^}]*\bcorsHeaders\b[^}]*\} from ['"]\.\.\/_shared\/cors\.ts['"]/,
        );
      });

      it("resolve com a request, nao sem", () => {
        expect(src).toContain("getCorsHeaders(req)");
        expect(src).not.toMatch(/getCorsHeaders\(\s*\)/);
      });

      it("resolve antes do preflight, senao o OPTIONS sai sem o id", () => {
        expect(src.indexOf("getCorsHeaders(req)")).toBeLessThan(
          src.indexOf("OPTIONS"),
        );
      });
    });
  }

  it("a constante estatica segue exportada para quem ainda depende dela", () => {
    const cors = readFileSync(
      join(process.cwd(), "supabase/functions/_shared/cors.ts"),
      "utf8",
    );
    expect(cors).toMatch(/export const corsHeaders/);
    expect(cors).toMatch(/export function getCorsHeaders/);
  });
});
